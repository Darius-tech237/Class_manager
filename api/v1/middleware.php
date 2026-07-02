<?php
// CLASS_MANAGER/api/v1/middleware.php
require_once __DIR__. '/../../config.php';

/**
 * @param array $rolesAutorises Ex: [1,2] pour ADMIN, PROF
 * @return array $user Infos de l'user connecté
 */
function requireAuth($rolesAutorises = []) {
    $headers = getallheaders();
    $authHeader = $headers['Authorization']?? '';

    if (!preg_match('/Bearer\s(\S+)/', $authHeader, $matches)) {
        http_response_code(401);
        echo json_encode(['status' => 'error', 'message' => 'Token manquant. Format: Bearer XXX']);
        exit();
    }
    $token = $matches[1];

    global $pdo;
    // 1. Vérif BDD: token existe + pas expiré + compte actif
    $stmt = $pdo->prepare("
        SELECT id_user, nom, prenom, email, id_role
        FROM utilisateur
        WHERE api_token =? AND token_expires_at > NOW() AND actif = 1
        LIMIT 1
    ");
    $stmt->execute([$token]);
    $user = $stmt->fetch();

    if (!$user) {
        http_response_code(401); // Unauthorized
        echo json_encode(['status' => 'error', 'message' => 'Token invalide, expire ou compte inactif']);
        exit();
    }

    // 2. Check Rôle
    if (!empty($rolesAutorises) &&!in_array((int)$user['id_role'], $rolesAutorises, true)) {
        http_response_code(403); // Forbidden
        echo json_encode(['status' => 'error', 'message' => 'Acces refuse. Role insuffisant']);
        exit();
    }

    return $user; // On renvoie les infos pour la route
}

/**
 * Pour /logout : Invalide le token direct
 * @param int $user_id id de l'utilisateur
 */
function revokeToken($user_id) {
    global $pdo;
    $stmt = $pdo->prepare("UPDATE utilisateur SET api_token = NULL, token_expires_at = NULL WHERE id_user =?");
    $stmt->execute([$user_id]);
}

/**
 * encodage rapide des erreur et du message en JSON
 * @param int $code code de l'erreur
 * @param string $msg message d'erreur
 */
function json_error(int $code, string $msg){
    http_response_code($code);
    echo json_encode(['status' => 'error', 'message' => $msg]);
}
?>
