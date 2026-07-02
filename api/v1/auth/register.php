<?php
require_once __DIR__ . "/../../../config.php";
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit(); }

require_once __DIR__ . '/../../../vendor/autoload.php'; // Composer

/**
 * @param int $code
 * @param array $data
 */
function json_response($code, $data) {
    http_response_code($code);
    echo json_encode($data);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST')
    json_response(405, ['status' => 'error', 'message' => 'Méthode non autorisée']);

// 1. Validation Back
$required = ['nom', 'prenom', 'matricule', 'telephone', 'password'];
foreach ($required as $field) {
    if (empty($_POST[$field])) json_response(400, ['message' => "Le champ $field est requis"]);
}
if (!preg_match('/^[6-9]\d{8}$/', $_POST['telephone'])) json_response(400, ['status' => 'error', 'message' => 'Téléphone invalide']);
if (strlen($_POST['password']) < 8) json_response(400, ['status' => 'error', 'message' => 'Mot de passe trop court']);

$password_hash = password_hash($_POST['password'], PASSWORD_BCRYPT);

try {
    // 2. Vérif doublon matricule/tel
    $stmt = $pdo->prepare("SELECT id FROM utilisateur WHERE matricule = ? OR telephone = ? LIMIT 1");
    $stmt->execute([$_POST['matricule'], $_POST['telephone']]);
    if ($stmt->fetch()) json_response(409, ['status' => 'error', 'message' => 'Matricule ou téléphone déjà utilisé']);

    // 3. Insert
    $stmt = $pdo->prepare("
        INSERT INTO utilisateur (nom, prenom, matricule, telephone, password_hash) 
        VALUES (?, ?, ?, ?, ?)
    ");
    $stmt->execute([
        $_POST['nom'], $_POST['prenom'], $_POST['matricule'], $_POST['telephone'], $password_hash
    ]);
    $userId = $pdo->lastInsertId();

    // 3. Génération du  token
    $token = bin2hex(random_bytes(32));
    $expires_at = date('Y-m-d H:i:s', time() + JWT_EXPIRATION);

    //stockage en BD
    $requete = $pdo->prepare("UPDATE utilisateur SET api_token = ?, token_expires_at = ? WHERE id_user = ?");
    $requete->execute([$token, $expires_at, $userId]);

    // 5. Réponse au Front
    json_response(201, [
        'message' => 'Utilisateur créé',
        'token' => $token,
        'user' => [
            'id' => $userId,
            'nom' => $_POST['nom'],
            'prenom' => $_POST['prenom'],
            'matricule' => $_POST['matricule'],
            'role' => ROLES[4]
        ]
    ]);

} catch (PDOException $e) {
    error_log($e->getMessage());
    json_response(500, ['message' => 'Erreur serveur BDD']);
}
