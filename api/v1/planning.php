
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
    // --- 2. Requête Préparée sur la Vue ---
    $sql = "SELECT 
                salle, 
                jour, 
                DATE_FORMAT(date_complete, '%Y-%m-%d') as date,
                cours, 
                horaire,
                filiere
            FROM vue_emploi_temps_general_v2
            WHERE filiere = :filiere 
              AND date_complete BETWEEN :debut AND :fin
            ORDER BY salle ASC, date_complete ASC, horaire ASC";

    $stmt = $pdo->prepare($sql);
    $stmt->execute([
        'filiere' => $filiere,
        'debut'   => $debut,
        'fin'     => $fin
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
