<?php
require_once __DIR__ . '/middleware.php';
require_once __DIR__ . '/../../config.php';

function planning_admin_response(int $status, array $payload): void
{
    http_response_code($status);
    $payload['status'] = $status >= 400 ? 'error' : 'success';
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit();
}

function planning_admin_input(): array
{
    $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
    if (stripos($contentType, 'application/json') !== false) {
        $input = json_decode(file_get_contents('php://input'), true);
        if (!is_array($input)) {
            planning_admin_response(400, ['message' => 'Corps JSON invalide']);
        }
        return $input;
    }
    return $_POST;
}

function planning_admin_time($value, string $field): string
{
    $value = trim((string) $value);
    if (!preg_match('/^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/', $value, $matches)) {
        throw new InvalidArgumentException("Format invalide pour $field (HH:MM ou HH:MM:SS)");
    }
    return sprintf('%s:%s:%s', $matches[1], $matches[2], $matches[3] ?? '00');
}

function planning_admin_load_xml(string $xml)
{
    $previous = libxml_use_internal_errors(true);
    try {
        return simplexml_load_string($xml, 'SimpleXMLElement', LIBXML_NONET | LIBXML_NOBLANKS);
    } finally {
        libxml_clear_errors();
        libxml_use_internal_errors($previous);
    }
}

function planning_admin_normalize_row(array $row, int $index, PDO $pdo): array
{
    $fields = ['id_salle', 'code_matiere', 'enseignant', 'filiere', 'jour', 'heure_debut', 'heure_fin', 'semestre', 'annee_academique'];
    foreach ($fields as $field) {
        if (!isset($row[$field]) || !is_scalar($row[$field]) || trim((string) $row[$field]) === '') {
            throw new InvalidArgumentException('Ligne ' . ($index + 1) . " : le champ $field est requis");
        }
    }

    $normalized = [];
    foreach ($fields as $field) {
        $normalized[$field] = trim((string) $row[$field]);
    }
    $row = $normalized;
    if (!ctype_digit($row['id_salle'])) {
        throw new InvalidArgumentException('Ligne ' . ($index + 1) . ' : id_salle doit être un identifiant numérique');
    }
    $row['id_salle'] = (int) $row['id_salle'];
    if (!in_array($row['jour'], ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'], true)) {
        throw new InvalidArgumentException('Ligne ' . ($index + 1) . ' : jour invalide');
    }
    if (!in_array($row['semestre'], ['1', '2'], true)) {
        throw new InvalidArgumentException('Ligne ' . ($index + 1) . ' : semestre invalide (1 ou 2)');
    }
    if (!preg_match('/^(\d{4})-(\d{4})$/', $row['annee_academique'], $yearMatches)
        || (int) $yearMatches[2] !== (int) $yearMatches[1] + 1) {
        throw new InvalidArgumentException('Ligne ' . ($index + 1) . ' : année académique invalide (AAAA-AAAA)');
    }
    foreach (['code_matiere' => 50, 'enseignant' => 40, 'filiere' => 100] as $field => $maximumLength) {
        $length = preg_match_all('/./us', $row[$field], $matches);
        if ($length === false || $length > $maximumLength) {
            throw new InvalidArgumentException('Ligne ' . ($index + 1) . " : le champ $field est invalide ou dépasse la longueur autorisée");
        }
    }

    $row['heure_debut'] = planning_admin_time($row['heure_debut'], 'heure_debut');
    $row['heure_fin'] = planning_admin_time($row['heure_fin'], 'heure_fin');
    if ($row['heure_debut'] >= $row['heure_fin']) {
        throw new InvalidArgumentException('Ligne ' . ($index + 1) . ' : heure_fin doit être après heure_debut');
    }

    $room = $pdo->prepare('SELECT id_salle, nom FROM salle WHERE id_salle = ? AND actif = 1');
    $room->execute([$row['id_salle']]);
    $roomData = $room->fetch(PDO::FETCH_ASSOC);
    if (!$roomData) {
        throw new InvalidArgumentException('Ligne ' . ($index + 1) . ' : salle inexistante ou inactive');
    }
    $row['salle'] = $roomData['nom'];
    return $row;
}

function planning_admin_parse_csv(string $path): array
{
    $handle = fopen($path, 'rb');
    if (!$handle) {
        throw new InvalidArgumentException('Impossible de lire le fichier CSV');
    }
    $firstLine = fgets($handle);
    if ($firstLine === false) {
        fclose($handle);
        throw new InvalidArgumentException('Le fichier CSV est vide');
    }
    $delimiter = substr_count($firstLine, ';') > substr_count($firstLine, ',') ? ';' : ',';
    rewind($handle);
    $headers = fgetcsv($handle, 0, $delimiter);
    if (!$headers) {
        fclose($handle);
        throw new InvalidArgumentException('En-têtes CSV invalides');
    }
    $headers[0] = preg_replace('/^\xEF\xBB\xBF/', '', (string) $headers[0]);
    $rows = [];
    while (($values = fgetcsv($handle, 0, $delimiter)) !== false) {
        if (count($values) === 1 && trim((string) $values[0]) === '') {
            continue;
        }
        if (count($values) !== count($headers)) {
            fclose($handle);
            throw new InvalidArgumentException('Une ligne CSV ne contient pas le même nombre de colonnes que l’en-tête');
        }
        $rows[] = array_combine($headers, $values);
    }
    fclose($handle);
    return $rows;
}

function planning_admin_parse_xlsx(string $path): array
{
    if (!class_exists('ZipArchive')) {
        throw new RuntimeException('L’extension PHP ZipArchive est nécessaire pour lire les fichiers XLSX');
    }
    $zip = new ZipArchive();
    if ($zip->open($path) !== true) {
        throw new InvalidArgumentException('Le fichier XLSX est illisible');
    }

    $sharedStrings = [];
    $sharedXml = $zip->getFromName('xl/sharedStrings.xml');
    if ($sharedXml !== false) {
        $shared = planning_admin_load_xml($sharedXml);
        if ($shared === false) {
            $zip->close();
            throw new InvalidArgumentException('Le fichier XLSX contient des chaînes invalides');
        }
        foreach ($shared->children('http://schemas.openxmlformats.org/spreadsheetml/2006/main')->si as $item) {
            $parts = [];
            $item->registerXPathNamespace('a', 'http://schemas.openxmlformats.org/spreadsheetml/2006/main');
            foreach ($item->xpath('.//a:t') ?: [] as $text) {
                $parts[] = (string) $text;
            }
            $sharedStrings[] = implode('', $parts);
        }
    }

    $workbookXml = $zip->getFromName('xl/workbook.xml');
    $relationsXml = $zip->getFromName('xl/_rels/workbook.xml.rels');
    if ($workbookXml === false || $relationsXml === false) {
        $zip->close();
        throw new InvalidArgumentException('Le classeur XLSX est incomplet');
    }
    $workbook = planning_admin_load_xml($workbookXml);
    $relations = planning_admin_load_xml($relationsXml);
    if ($workbook === false || $relations === false) {
        $zip->close();
        throw new InvalidArgumentException('La structure du classeur XLSX est invalide');
    }
    $workbookNs = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    $relationshipNs = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    $relationshipId = null;
    $workbook->registerXPathNamespace('a', $workbookNs);
    $firstSheet = $workbook->xpath('//a:sheets/a:sheet')[0] ?? null;
    if ($firstSheet !== null) {
        $relationshipId = (string) ($firstSheet->attributes($relationshipNs)['id'] ?? '');
    }
    $target = null;
    $relationsNs = 'http://schemas.openxmlformats.org/package/2006/relationships';
    foreach ($relations->children($relationsNs)->Relationship as $relation) {
        if ((string) $relation['Id'] === $relationshipId) {
            $target = ltrim((string) $relation['Target'], '/');
            break;
        }
    }
    if ($target !== null && strpos($target, 'xl/') !== 0) {
        $target = 'xl/' . $target;
    }
    if ($target === null || !preg_match('~^xl/worksheets/[^/]+\.xml$~', $target)) {
        $zip->close();
        throw new InvalidArgumentException('La première feuille XLSX est introuvable');
    }
    $sheetXml = $zip->getFromName($target);
    $zip->close();
    if ($sheetXml === false) {
        throw new InvalidArgumentException('Le classeur XLSX ne contient pas de première feuille lisible');
    }
    $sheet = planning_admin_load_xml($sheetXml);
    if ($sheet === false) {
        throw new InvalidArgumentException('La première feuille XLSX est invalide');
    }

    $ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    $sheet->registerXPathNamespace('a', $ns);
    $matrix = [];
    foreach ($sheet->xpath('//a:sheetData/a:row') ?: [] as $xmlRow) {
        $values = [];
        foreach ($xmlRow->children($ns)->c as $cell) {
            $reference = (string) $cell['r'];
            preg_match('/^[A-Z]+/', $reference, $columnMatch);
            $column = 0;
            foreach (str_split($columnMatch[0] ?? '') as $letter) {
                $column = $column * 26 + ord($letter) - 64;
            }
            $column--;
            $type = (string) $cell['t'];
            $value = (string) ($cell->children($ns)->v ?? '');
            if ($type === 's') {
                $value = $sharedStrings[(int) $value] ?? '';
            } elseif ($type === 'inlineStr') {
                $textParts = [];
                $cell->registerXPathNamespace('a', $ns);
                foreach ($cell->xpath('.//a:t') ?: [] as $text) {
                    $textParts[] = (string) $text;
                }
                $value = implode('', $textParts);
            }
            $values[$column] = $value;
        }
        if ($values) {
            $maxColumn = max(array_keys($values));
            $matrix[] = array_replace(array_fill(0, $maxColumn + 1, ''), $values);
        }
    }
    if (count($matrix) < 2) {
        throw new InvalidArgumentException('Le classeur XLSX doit contenir une ligne d’en-têtes et au moins un cours');
    }
    $headers = array_values($matrix[0]);
    $rows = [];
    foreach (array_slice($matrix, 1) as $values) {
        $values = array_values($values);
        if (count(array_filter($values, static fn($value) => trim((string) $value) !== '')) === 0) {
            continue;
        }
        $values = array_pad($values, count($headers), '');
        if (count($values) !== count($headers)) {
            throw new InvalidArgumentException('Une ligne XLSX ne contient pas le même nombre de colonnes que l’en-tête');
        }
        $row = array_combine($headers, $values);
        foreach (['heure_debut', 'heure_fin'] as $timeField) {
            if (isset($row[$timeField]) && is_numeric($row[$timeField])) {
                $fraction = (float) $row[$timeField];
                if ($fraction >= 0 && $fraction < 1) {
                    $seconds = (int) round($fraction * 86400) % 86400;
                    $row[$timeField] = sprintf('%02d:%02d:%02d', intdiv($seconds, 3600), intdiv($seconds % 3600, 60), $seconds % 60);
                }
            }
        }
        $rows[] = $row;
    }
    return $rows;
}

function planning_admin_conflicts(PDO $pdo, array $row): array
{
    $stmt = $pdo->prepare(
        "SELECT e.id_emploi, e.code_matiere, e.enseignant, e.filiere, e.heure_debut, e.heure_fin, s.nom AS salle
         FROM emploi_temps_v2 e
         JOIN salle s ON s.id_salle = e.id_salle
         WHERE e.id_salle = :room AND e.jour = :day AND e.semestre = :semester
           AND e.annee_academique = :year AND e.annule = 0
           AND e.heure_debut < :end_time AND e.heure_fin > :start_time
         ORDER BY e.heure_debut"
    );
    $stmt->execute([
        'room' => $row['id_salle'],
        'day' => $row['jour'],
        'semester' => $row['semestre'],
        'year' => $row['annee_academique'],
        'end_time' => $row['heure_fin'],
        'start_time' => $row['heure_debut'],
    ]);
    return $stmt->fetchAll(PDO::FETCH_ASSOC);
}

$user = requireAuth([1]);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    planning_admin_response(405, ['message' => 'Méthode non autorisée']);
}

try {
    $input = planning_admin_input();
    $action = $input['action'] ?? '';

    if ($action === 'options') {
        $programsByYear = [];
        $programRows = $pdo->query(
            'SELECT DISTINCT annee_academique, filiere FROM emploi_temps_v2
             WHERE annule = 0 ORDER BY annee_academique DESC, filiere'
        )->fetchAll(PDO::FETCH_ASSOC);
        foreach ($programRows as $program) {
            $programsByYear[$program['annee_academique']][] = $program['filiere'];
        }
        $years = $pdo->query(
            'SELECT DISTINCT annee_academique FROM emploi_temps_v2 ORDER BY annee_academique DESC'
        )->fetchAll(PDO::FETCH_COLUMN);
        $currentYear = (int) date('Y');
        if ((int) date('n') < 9) {
            $currentYear--;
        }
        $currentAcademicYear = $currentYear . '-' . ($currentYear + 1);
        if (!in_array($currentAcademicYear, $years, true)) {
            array_unshift($years, $currentAcademicYear);
        }

        $rooms = $pdo->query(
            'SELECT id_salle, nom, campus FROM salle ORDER BY campus, nom'
        )->fetchAll(PDO::FETCH_ASSOC);
        planning_admin_response(200, ['years' => $years, 'rooms' => $rooms, 'filieres' => $programsByYear]);
    }

    if ($action === 'list') {
        $yearInput = $input['annee_academique'] ?? '';
        if (!is_scalar($yearInput)) {
            planning_admin_response(400, ['message' => 'Année académique invalide']);
        }
        $year = trim((string) $yearInput);
        $type = $input['type'] ?? '';
        $filter = $input['filter'] ?? '';
        if (!preg_match('/^(\d{4})-(\d{4})$/', $year, $yearParts)
            || (int) $yearParts[2] !== (int) $yearParts[1] + 1) {
            planning_admin_response(400, ['message' => 'Année académique invalide']);
        }
        if (!in_array($type, ['filiere', 'salle'], true) || !is_scalar($filter) || trim((string) $filter) === '') {
            planning_admin_response(400, ['message' => 'Choisissez une filière ou une salle']);
        }
        $where = $type === 'salle' ? 'e.id_salle = :filter' : 'e.filiere = :filter';
        if ($type === 'salle' && !ctype_digit((string) $filter)) {
            planning_admin_response(400, ['message' => 'Identifiant de salle invalide']);
        }
        $stmt = $pdo->prepare(
            "SELECT e.id_emploi, e.jour, e.code_matiere, e.enseignant, e.filiere,
                    e.semestre, e.heure_debut, e.heure_fin, s.id_salle, s.nom AS salle
             FROM emploi_temps_v2 e
             JOIN salle s ON s.id_salle = e.id_salle
             WHERE $where AND e.annee_academique = :year AND e.annule = 0
             ORDER BY FIELD(e.jour, 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'),
                      e.heure_debut, e.filiere, s.nom"
        );
        $stmt->execute([
            'filter' => $type === 'salle' ? (int) $filter : trim((string) $filter),
            'year' => $year,
        ]);
        planning_admin_response(200, [
            'annee_academique' => $year,
            'type' => $type,
            'filter' => (string) $filter,
            'data' => $stmt->fetchAll(PDO::FETCH_ASSOC),
        ]);
    }

    if ($action === 'preview') {
        if (!isset($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
            planning_admin_response(400, ['message' => 'Veuillez sélectionner un fichier valide']);
        }
        if ($_FILES['file']['size'] > 5 * 1024 * 1024) {
            planning_admin_response(400, ['message' => 'Le fichier ne doit pas dépasser 5 Mo']);
        }
        $extension = strtolower(pathinfo($_FILES['file']['name'], PATHINFO_EXTENSION));
        if ($extension === 'csv') {
            $inputRows = planning_admin_parse_csv($_FILES['file']['tmp_name']);
        } elseif ($extension === 'xlsx') {
            $inputRows = planning_admin_parse_xlsx($_FILES['file']['tmp_name']);
        } else {
            planning_admin_response(400, ['message' => 'Format accepté : CSV ou XLSX']);
        }
        if (!$inputRows || count($inputRows) > 500) {
            planning_admin_response(400, ['message' => 'Le fichier doit contenir entre 1 et 500 cours']);
        }
        $requiredHeaders = ['id_salle', 'code_matiere', 'enseignant', 'filiere', 'jour', 'heure_debut', 'heure_fin', 'semestre', 'annee_academique'];
        $headers = array_map(static fn($header) => trim((string) $header), array_keys($inputRows[0]));
        if (array_diff($requiredHeaders, $headers)) {
            planning_admin_response(400, [
                'message' => 'En-têtes requis : ' . implode(', ', $requiredHeaders),
            ]);
        }
        $rows = [];
        $conflicts = [];
        $seen = [];
        foreach ($inputRows as $index => $row) {
            $normalized = planning_admin_normalize_row($row, $index, $pdo);
            $existing = planning_admin_conflicts($pdo, $normalized);
            $key = implode('|', [
                $normalized['id_salle'],
                $normalized['jour'],
                $normalized['semestre'],
                $normalized['annee_academique'],
            ]);
            foreach ($seen[$key] ?? [] as $prior) {
                if ($prior['heure_debut'] < $normalized['heure_fin'] && $prior['heure_fin'] > $normalized['heure_debut']) {
                    $existing[] = [
                        'id_emploi' => null,
                        'code_matiere' => $prior['code_matiere'],
                        'enseignant' => $prior['enseignant'],
                        'filiere' => $prior['filiere'],
                        'heure_debut' => $prior['heure_debut'],
                        'heure_fin' => $prior['heure_fin'],
                        'salle' => $prior['salle'],
                        'ligne_import' => $prior['index'] + 1,
                    ];
                }
            }
            if ($existing) {
                $conflicts[] = ['index' => $index, 'cours' => $existing];
            }
            $normalized['index'] = $index;
            $rows[] = $normalized;
            $seen[$key][] = $normalized;
        }
        planning_admin_response(200, ['rows' => $rows, 'conflicts' => $conflicts]);
    }

    if ($action !== 'commit' || !isset($input['rows']) || !is_array($input['rows']) || !$input['rows']) {
        planning_admin_response(400, ['message' => 'Action ou liste de cours invalide']);
    }
    if (count($input['rows']) > 500) {
        planning_admin_response(400, ['message' => 'Un import est limité à 500 cours']);
    }
    $resolutions = is_array($input['resolutions'] ?? null) ? $input['resolutions'] : [];
    $rows = [];
    foreach ($input['rows'] as $index => $row) {
        if (!is_array($row)) {
            planning_admin_response(400, ['message' => 'Données de cours invalides']);
        }
        $rows[] = planning_admin_normalize_row($row, (int) $index, $pdo);
    }

    $pdo->beginTransaction();
    $inserted = 0;
    $skipped = 0;
    foreach ($rows as $index => $row) {
        $conflicts = planning_admin_conflicts($pdo, $row);
        if ($conflicts) {
            $resolution = $resolutions[(string) $index] ?? null;
            if ($resolution === 'cancel') {
                $pdo->rollBack();
                planning_admin_response(409, ['message' => 'Import annulé']);
            }
            if ($resolution === 'ignore') {
                $skipped++;
                continue;
            }
            if ($resolution !== 'replace') {
                $pdo->rollBack();
                planning_admin_response(409, [
                    'message' => 'Un conflit est apparu ou doit être résolu avant l’enregistrement',
                    'conflicts' => [['index' => $index, 'cours' => $conflicts]],
                ]);
            }
            $ids = array_values(array_filter(array_map(static fn($item) => $item['id_emploi'], $conflicts)));
            if ($ids) {
                $placeholders = implode(',', array_fill(0, count($ids), '?'));
                $update = $pdo->prepare("UPDATE emploi_temps_v2 SET annule = 1 WHERE id_emploi IN ($placeholders)");
                $update->execute($ids);
            }
        }

        $insert = $pdo->prepare(
            'INSERT INTO emploi_temps_v2
             (id_salle, code_matiere, enseignant, filiere, jour, heure_debut, heure_fin, semestre, annee_academique)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $insert->execute([
            $row['id_salle'], $row['code_matiere'], $row['enseignant'], $row['filiere'],
            $row['jour'], $row['heure_debut'], $row['heure_fin'], $row['semestre'], $row['annee_academique'],
        ]);
        $inserted++;
    }
    $pdo->commit();
    planning_admin_response(201, ['message' => 'Emploi du temps enregistré', 'inserted' => $inserted, 'skipped' => $skipped]);
} catch (InvalidArgumentException $e) {
    planning_admin_response(400, ['message' => $e->getMessage()]);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log($e->getMessage());
    planning_admin_response(500, ['message' => 'Erreur serveur lors de l’enregistrement du planning']);
}
