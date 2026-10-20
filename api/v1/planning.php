
<?php
require_once '../../config.php';

// --- 1. Validation des Entrées ---
$filiere = $_GET['filiere'] ?? null;
$salleId = $_GET['salle_id'] ?? null;
$action  = $_GET['action'] ?? null;
$debut   = $_GET['debut'] ?? null; // Format: YYYY-MM-DD
$fin     = $_GET['fin'] ?? null;

if ($action === 'salles') {
    try {
        $stmt = $pdo->query("SELECT id_salle, nom, campus, capacite, `type` FROM salle WHERE actif = 1 ORDER BY campus, nom");
        echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_ASSOC)], JSON_UNESCAPED_UNICODE);
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => 'Erreur serveur']);
    }
    exit();
}

if ($action === 'filieres') {
    try {
        $annee = date('Y') . '-' . (date('Y') + 1);
        $stmt = $pdo->prepare("SELECT DISTINCT filiere FROM emploi_temps_v2 WHERE annule = 0 AND annee_academique = :annee ORDER BY filiere");
        $stmt->execute(['annee' => $annee]);
        echo json_encode(['status' => 'success', 'data' => $stmt->fetchAll(PDO::FETCH_COLUMN)], JSON_UNESCAPED_UNICODE);
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => 'Erreur serveur']);
    }
    exit();
}

if ((!$filiere && !$salleId) || ($filiere && $salleId) || !$debut || !$fin) {
    http_response_code(400); // Bad Request
    echo json_encode(['status' => 'error', 'message' => 'Fournir une filiere ou une salle, ainsi que debut et fin']);
    exit();
}

if ($salleId !== null && !ctype_digit((string) $salleId)) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Identifiant de salle invalide']);
    exit();
}

$datePattern = '/^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[1-2][0-9]|3[0-1])$/';
if (!preg_match($datePattern, $debut) || !preg_match($datePattern, $fin)) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Format date invalide. Utiliser YYYY-MM-DD']);
    exit();
}
if ($debut > $fin) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'La date de début doit être antérieure ou égale à la date de fin']);
    exit();
}

try {
    // --- 2. Requête préparée sur la table actuelle du planning ---
        $sql = "SELECT
                                s.id_salle,
                s.nom AS salle,
                e.jour,
                NULL AS date,
                CONCAT(e.code_matiere, ' - ', e.enseignant) AS cours,
                                e.code_matiere AS matiere,
                                e.enseignant,
                CONCAT(TIME_FORMAT(e.heure_debut, '%Hh%i'), ' - ', TIME_FORMAT(e.heure_fin, '%Hh%i')) AS horaire,
                e.filiere
            FROM emploi_temps_v2 e
            JOIN salle s ON e.id_salle = s.id_salle
                        WHERE " . ($salleId !== null ? 'e.id_salle = :salle_id' : 'e.filiere = :filiere') . "
              AND e.annule = 0
              AND e.annee_academique = :annee
                        ORDER BY FIELD(e.jour, 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'), e.heure_debut ASC";

    $stmt = $pdo->prepare($sql);
    $annee = date('Y') . '-' . (date('Y') + 1);
    $params = ['annee' => $annee];
    $params[$salleId !== null ? 'salle_id' : 'filiere'] = $salleId !== null ? (int) $salleId : $filiere;
    $stmt->execute($params);

    $data = $stmt->fetchAll();

    // --- 3. Format de Réponse Standard ---
    http_response_code(200);
    echo json_encode([
        'status' => 'success',
        'meta' => [
            'filiere' => $filiere,
            'salle_id' => $salleId,
            'semaine' => $debut . ' -> ' . $fin,
            'total_cours' => count($data)
        ],
        'data' => $data
    ], JSON_UNESCAPED_UNICODE);

} catch (Exception $e) {
    // --- 4. Gestion Erreur Serveur ---
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Erreur serveur: ' . $e->getMessage()]);
}
?>
