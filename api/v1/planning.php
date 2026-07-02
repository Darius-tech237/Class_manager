
<?php
require_once '../../config.php';

// --- 1. Validation des Entrées ---
$filiere = $_GET['filiere'] ?? null;
$debut   = $_GET['debut'] ?? null; // Format: YYYY-MM-DD
$fin     = $_GET['fin'] ?? null;

if (!$filiere || !$debut || !$fin) {
    http_response_code(400); // Bad Request
    echo json_encode(['status' => 'error', 'message' => 'Parametres manquants: filiere, debut, fin sont requis']);
    exit();
}

if (!preg_match("/^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[1-2][0-9]|3[0-1])$/", $debut)) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Format date invalide. Utiliser YYYY-MM-DD']);
    exit();
}

try {
    // --- 2. Requête préparée sur la table actuelle du planning ---
    $sql = "SELECT 
                s.nom AS salle,
                e.jour,
                NULL AS date,
                CONCAT(e.code_matiere, ' - ', e.enseignant) AS cours,
                CONCAT(TIME_FORMAT(e.heure_debut, '%Hh%i'), ' - ', TIME_FORMAT(e.heure_fin, '%Hh%i')) AS horaire,
                e.filiere
            FROM emploi_temps_v2 e
            JOIN salle s ON e.id_salle = s.id_salle
            WHERE e.filiere = :filiere
              AND e.annule = 0
            ORDER BY s.nom ASC, e.jour ASC, e.heure_debut ASC";

    $stmt = $pdo->prepare($sql);
    $stmt->execute([
        'filiere' => $filiere,
    ]);
    
    $data = $stmt->fetchAll();

    // --- 3. Format de Réponse Standard ---
    http_response_code(200);
    echo json_encode([
        'status' => 'success',
        'meta' => [
            'filiere' => $filiere,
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
