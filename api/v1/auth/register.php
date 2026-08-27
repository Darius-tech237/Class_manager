<?php
require_once __DIR__ . '/../../../config.php';
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit(); }

function json_response($code, $data) {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_response(405, ['status' => 'error', 'message' => 'Méthode non autorisée']);
}

$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) {
    $input = $_POST;
}

$required = ['nom', 'prenom', 'matricule', 'telephone', 'password'];
foreach ($required as $field) {
    if (!isset($input[$field]) || trim((string) $input[$field]) === '') {
        json_response(400, ['status' => 'error', 'message' => "Le champ $field est requis"]);
    }
}
//NOTE: si r'ajout de l'onglet emali
// if (!filter_var($input['email'], FILTER_VALIDATE_EMAIL)) {
//     json_response(400, ['status' => 'error', 'message' => 'Adresse email invalide']);
// }

if (strlen((string) $input['password']) < 8) {
    json_response(400, ['status' => 'error', 'message' => 'Mot de passe trop court']);
}

$password_hash = password_hash((string) $input['password'], PASSWORD_BCRYPT);

try {
    $stmt = $pdo->prepare('SELECT id_user FROM utilisateur WHERE tel = ? OR matricule = ? LIMIT 1');
    $stmt->execute([(string) $input['telephone'], (string) $input['matricule']]);
    if ($stmt->fetch()) {
        json_response(409, ['status' => 'error', 'message' => 'Numéro de téléphone ou matricule déjà utilisé']);
    }

    $stmt = $pdo->prepare('INSERT INTO utilisateur (nom, prenom, tel, password_hash, matricule, id_role) VALUES (?, ?, ?, ?, ?, ?)');
    $stmt->execute([
        trim((string) $input['nom']),
        trim((string) $input['prenom']),
        trim((string) $input['telephone']),
        $password_hash,
        trim((string) $input['matricule']),
        4
    ]);

    $userId = (int) $pdo->lastInsertId();

    $token = bin2hex(random_bytes(32));
    $expires_at = date('Y-m-d H:i:s', time() + JWT_EXPIRATION);

    $requete = $pdo->prepare('UPDATE utilisateur SET api_token = ?, token_expires_at = ? WHERE id_user = ?');
    $requete->execute([$token, $expires_at, $userId]);

    json_response(201, [
        'status' => 'success',
        'message' => 'Utilisateur créé',
        'token' => $token,
        'user' => [
            'id_user' => $userId,
            'nom' => trim((string) $input['nom']),
            'prenom' => trim((string) $input['prenom']),
            'tel' => trim((string) $input['telephone']),
            'matricule' => trim((string) $input['matricule']),
            'role_id' => 4,
            'role' => ROLES[4]
        ]
    ]);
} catch (PDOException $e) {
    error_log($e->getMessage());
    json_response(500, ['status' => 'error', 'message' => 'Erreur serveur BDD']);
}
