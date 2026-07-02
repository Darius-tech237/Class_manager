<?php
require_once __DIR__ . '/../../../config.php'; // Contient PDO + JWT_SECRET + vendor/autoload.php

if ($_SERVER['REQUEST_METHOD']!== 'POST') {
    http_response_code(405);
    echo json_encode(['status' => 'error', 'message' => 'Methode non autorisee. Use POST']);
    exit();
}

$input = json_decode(file_get_contents('php://input'), true);
$login = trim($input['login']?? ''); // email OU matricule
$password = $input['password']?? '';

if (empty($login) || empty($password)) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Champs login et password requis']);
    exit();
}

try {
    // 1. Chercher user par email OU matricule ET actif = 1
    $sql = "SELECT id_user, nom, prenom, email, matricule, id_role, password_hash
            FROM utilisateur
            WHERE (email = :login_email OR matricule = :login_matricule) AND actif = 1
            LIMIT 1";
    $stmt = $pdo->prepare($sql);
    $stmt->execute([
        'login_email' => $login,
        'login_matricule' => $login,
    ]);
    $user = $stmt->fetch();

    // 2. Vérif mot de passe
    if (!$user ||!password_verify($password, $user['password_hash'])) {
        http_response_code(401); // Unauthorized
        echo json_encode(['status' => 'error', 'message' => 'Identifiants invalides ou compte inactif']);
        exit();
    }

    // 3. Génération du  token
    $token = bin2hex(random_bytes(32));
    $expires_at = date('Y-m-d H:i:s', time() + JWT_EXPIRATION);

    //stockage en BD
    $requete = $pdo->prepare("UPDATE utilisateur SET api_token = ?, token_expires_at = ? WHERE id_user = ?");
    $requete->execute([$token, $expires_at, $user["id_user"]]);

    // 4. Réponse standard
    http_response_code(200);
    echo json_encode([
        'status' => 'success',
        'data' => [
            'access_token' => $token,
            'token_type' => 'Bearer',
            'expires_in' => JWT_EXPIRATION,
            'user' => [
                'id_user' => (int)$user["id_user"],
                'nom' => $user['nom'],
                'prenom' => $user['prenom'],
                'role_id' => (int)$user['id_role'],
                'role' => ROLES[(int)$user['id_role']] ?? null,
                'email' => $user['email']
            ]
        ]
    ], JSON_UNESCAPED_UNICODE);

} catch (Exception $e) {
    error_log($e->getMessage()); // Pour les logs serveur
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Erreur serveur']);
}
?>
