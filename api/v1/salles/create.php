<?php
require_once __DIR__ . "/../../../config.php";
require_once __DIR__ . "/../middleware.php";

requireAuth([1]);

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    json_error(405, "Méthode invalide, la bonne méthode est POST");
}

$nom = isset($_POST['nom']) ? trim($_POST['nom']) : '';
$capacite = isset($_POST['capacite']) ? (int) $_POST['capacite'] : 0;
$campus = isset($_POST['campus']) ? trim($_POST['campus']) : '';
$type = isset($_POST['type']) ? trim($_POST['type']) : '';
$validationInput = isset($_POST['necessiteValidation']) ? (string) $_POST['necessiteValidation'] : '0';

if ($nom === '') {
    json_error(400, "Donnez le nom de la salle");
}
if ($capacite <= 0) {
    json_error(400, "Capacité invalide ou absente");
}
if (!in_array(strtoupper($campus), ['A', 'B', 'C'], true)) {
    json_error(400, "Campus invalide");
}
if (!in_array($type, ['Amphi', 'Labo', 'Salle', 'Salle reunion'], true)) {
    json_error(400, "Type invalide");
}
if (!in_array($validationInput, ['0', '1', 'false', 'true'], true)) {
    json_error(400, "Valeur de validation invalide");
}
$necessiteValidation = $type === 'Salle reunion' || in_array($validationInput, ['1', 'true'], true);

try {
    $nom = strtoupper($nom);
    $campus = strtoupper($campus);

    $sql = "SELECT id_salle FROM salle WHERE nom = :nom LIMIT 1";
    $stmt = $pdo->prepare($sql);
    $stmt->execute([':nom' => $nom]);
    $existing = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($existing) {
        $sql = "UPDATE salle SET capacite = :capacite, campus = :campus, `type` = :type, necessiteValidation = :necessiteValidation WHERE id_salle = :id_salle";
        $stmt = $pdo->prepare($sql);
        $success = $stmt->execute([
            ':capacite' => $capacite,
            ':campus' => $campus,
            ':type' => $type,
            ':necessiteValidation' => $necessiteValidation ? 1 : 0,
            ':id_salle' => $existing['id_salle'],
        ]);
        $message = "Salle mise à jour avec succès";
    } else {
        $sql = "INSERT INTO salle (nom, capacite, campus, `type`, necessiteValidation) VALUES (:nom, :capacite, :campus, :type, :necessiteValidation)";
        $stmt = $pdo->prepare($sql);
        $success = $stmt->execute([
            ':nom' => $nom,
            ':capacite' => $capacite,
            ':campus' => $campus,
            ':type' => $type,
            ':necessiteValidation' => $necessiteValidation ? 1 : 0,
        ]);
        $message = "Salle créée avec succès";
    }

    if (!$success) {
        json_error(500, "Échec de l'enregistrement de la salle");
    }

    echo json_encode([
        'status' => 'success',
        'message' => $message,
    ], JSON_UNESCAPED_UNICODE);
} catch (Exception $e) {
    error_log($e->getMessage());
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Erreur serveur']);
}
?>