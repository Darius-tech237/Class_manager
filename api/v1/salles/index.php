<?php
require_once __DIR__ . "/../../../config.php";
require_once __DIR__ . "/../middleware.php";

requireAuth([1]);

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    json_error(405, "Méthode invalide, la bonne méthode est GET");
}

try {
    $stmt = $pdo->query("SELECT id_salle, nom, capacite, campus, `type`, actif, necessiteValidation FROM salle ORDER BY campus, nom");
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['status' => 'success', 'data' => $rows], JSON_UNESCAPED_UNICODE);
} catch (Exception $e) {
    error_log($e->getMessage());
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Erreur serveur']);
}
?>