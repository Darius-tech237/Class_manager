<?php
require_once __DIR__ . '/../middleware.php';
require_once __DIR__ . '/../../../config.php';

function json_response($code, $data) {
    http_response_code($code);
    $payload = is_array($data) ? $data : ['message' => (string) $data];
    $payload['status'] = $code >= 400 ? 'error' : 'success';
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit();
}

function read_request_input() {
    $contentType = $_SERVER['CONTENT_TYPE'] ?? '';

    if (stripos($contentType, 'application/json') !== false) {
        $rawBody = file_get_contents('php://input');
        $decoded = json_decode($rawBody, true);

        if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
            return $decoded;
        }
    }

    return $_POST;
}

function normalize_time(string $value): string {
    if (!preg_match('/^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/', $value, $matches)) {
        throw new InvalidArgumentException('Format heure invalide. HH:MM ou HH:MM:SS');
    }

    return sprintf('%s:%s:%s', $matches[1], $matches[2], $matches[3] ?? '00');
}

function table_exists(PDO $pdo, string $table): bool {
    $stmt = $pdo->prepare('SHOW TABLES LIKE ?');
    $stmt->execute([$table]);
    return (bool) $stmt->fetch();
}

function column_exists(PDO $pdo, string $table, string $column): bool {
    $stmt = $pdo->prepare("SHOW COLUMNS FROM `$table` LIKE ?");
    $stmt->execute([$column]);
    return (bool) $stmt->fetch();
}

$user = requireAuth([1, 2, 3, 4]);

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_response(405, ['message' => 'Méthode non autorisée']);
}

$input = read_request_input();
$input['id_user'] = $user['id_user'];

$required = ['id_salle', 'jour', 'heure_debut', 'heure_fin', 'semestre', 'motif'];
foreach ($required as $field) {
    if (!isset($input[$field]) || trim((string) $input[$field]) === '') {
        json_response(400, ['message' => "Le champ $field est requis"]);
    }
}

$allowedJours = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
if (!in_array($input['jour'], $allowedJours, true)) {
    json_response(400, ['message' => 'Jour invalide. Valeurs autorisées : ' . implode(', ', $allowedJours)]);
}

$allowedMotifs = ['cours_hors_prog', 'TD_hors_prog', 'etude_groupe', 'CC', 'autre'];
if (!in_array($input['motif'], $allowedMotifs, true)) {
    json_response(400, ['message' => 'Motif invalide']);
}

if (!in_array($input['semestre'], ['1', '2'], true)) {
    json_response(400, ['message' => 'Semestre invalide. Utilisez 1 ou 2']);
}

try {
    $h_debut = normalize_time((string) $input['heure_debut']);
    $h_fin = normalize_time((string) $input['heure_fin']);

    if ($h_debut >= $h_fin) {
        json_response(400, ['message' => 'heure_fin doit être > heure_debut']);
    }

    $pdo->beginTransaction();

    $planningTable = null;
    foreach (['emploi_temps_v2', 'emploi_temps', 'emploi_de_temps'] as $candidate) {
        if (table_exists($pdo, $candidate)) {
            $planningTable = $candidate;
            break;
        }
    }

    if ($planningTable) {
        $sqlCours = "SELECT id_emploi AS id, 'cours' AS type, enseignant, code_matiere, filiere, heure_debut, heure_fin FROM `$planningTable` WHERE id_salle = ? AND jour = ? AND heure_debut < ? AND heure_fin > ?";
        $paramsCours = [$input['id_salle'], $input['jour'], $h_fin, $h_debut];

        if (column_exists($pdo, $planningTable, 'annule')) {
            $sqlCours .= ' AND annule = 0';
        }

        if (column_exists($pdo, $planningTable, 'semestre')) {
            $sqlCours .= ' AND semestre = ?';
            $paramsCours[] = $input['semestre'];
        }

        if (column_exists($pdo, $planningTable, 'annee_academique')) {
            $sqlCours .= ' AND annee_academique = ?';
            $paramsCours[] = $input['annee_academique'] ?? null;
        }

        $sqlCours .= ' LIMIT 1';

        $stmt = $pdo->prepare($sqlCours);
        $stmt->execute($paramsCours);

        if ($conflit = $stmt->fetch(PDO::FETCH_ASSOC)) {
            $pdo->rollBack();
            json_response(409, [
                'message' => 'Conflit: Salle occupée par un cours',
                'conflit' => $conflit
            ]);
        }
    }

    $reservationTable = 'reservation';
    $sqlResa = "SELECT id_resa AS id, 'reservation' AS type, id_user, motif, statut, heure_debut, heure_fin, commentaire FROM `$reservationTable` WHERE id_salle = ? AND jour = ? AND statut = 'confirmée' AND heure_debut < ? AND heure_fin > ?";
    $paramsResa = [$input['id_salle'], $input['jour'], $h_fin, $h_debut];

    if (column_exists($pdo, $reservationTable, 'semestre')) {
        $sqlResa .= ' AND semestre = ?';
        $paramsResa[] = $input['semestre'];
    }

    if (column_exists($pdo, $reservationTable, 'annee_academique')) {
        $sqlResa .= ' AND annee_academique = ?';
        $paramsResa[] = $input['annee_academique'] ?? null;
    }

    $sqlResa .= ' LIMIT 1';

    $stmt = $pdo->prepare($sqlResa);
    $stmt->execute($paramsResa);

    if ($conflit = $stmt->fetch(PDO::FETCH_ASSOC)) {
        $pdo->rollBack();
        json_response(409, [
            'message' => 'Conflit: Salle déjà réservée',
            'conflit' => $conflit
        ]);
    }

    $statut = 'confirmée';
    if (table_exists($pdo, 'salle') && column_exists($pdo, 'salle', 'necessiteValidation')) {
        $stmt = $pdo->prepare('SELECT necessiteValidation FROM salle WHERE id_salle = ?');
        $stmt->execute([$input['id_salle']]);
        if ((int) $stmt->fetchColumn() === 1) {
            $statut = 'en_attente';
        }
    }

    $columns = ['id_user', 'id_salle', 'jour', 'heure_debut', 'heure_fin', 'semestre', 'motif', 'statut', 'commentaire'];
    $placeholders = implode(', ', array_fill(0, count($columns), '?'));

    $stmt = $pdo->prepare("INSERT INTO reservation (" . implode(', ', $columns) . ") VALUES ($placeholders)");
    $stmt->execute([
        $input['id_user'],
        $input['id_salle'],
        $input['jour'],
        $h_debut,
        $h_fin,
        $input['semestre'],
        $input['motif'],
        $statut,
        $input['commentaire'] ?? null,
    ]);

    $pdo->commit();
    json_response(201, [
        'message' => 'Réservation créée',
        'id_resa' => (int) $pdo->lastInsertId(),
        'statut' => $statut
    ]);
} catch (InvalidArgumentException $e) {
    json_response(400, ['message' => $e->getMessage()]);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log($e->getMessage());
    json_response(500, ['message' => 'Erreur serveur BDD']);
}
