<?php
// CLASS_MANAGER/api/v1/middleware.php
require_once __DIR__. '/../../config.php';

/**
 * @param array $rolesAutorises Ex: [1,2] pour ADMIN, PROF
 * @return array $user Infos de l'user connecté
 */
function requireAuth($rolesAutorises = []) {
    $authHeader = '';
    if (function_exists('getallheaders')) {
        $headers = getallheaders();
        $authHeader = $headers['Authorization'] ?? $headers['authorization'] ?? '';
    }
    if (!$authHeader) {
        $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    }

    if (!preg_match('/Bearer\s(\S+)/i', trim($authHeader), $matches)) {
        http_response_code(401);
        echo json_encode(['status' => 'error', 'message' => 'Token absent. Format: Bearer XXX']);
        exit();
    }
    $token = $matches[1];

    global $pdo;
    // 1. Vérif BDD: token existe et compte actif
    $stmt = $pdo->prepare("SELECT id_user, nom, prenom, tel, id_role, token_expires_at
        FROM utilisateur
        WHERE api_token = ? AND actif = 1
        LIMIT 1");
    $stmt->execute([$token]);
    $user = $stmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(['status' => 'error', 'message' => 'Token invalide ou compte inactif']);
        exit();
    }

    if (empty($user['token_expires_at']) || $user['token_expires_at'] <= date('Y-m-d H:i:s')) {
        http_response_code(401);
        echo json_encode(['status' => 'error', 'message' => 'Token expiré']);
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

function expireToken(){
    $now = date("Y-m-d H:i:s");
    global $pdo;
    $stmt = $pdo->prepare("UPDATE utilisateur SET api_token = NULL, token_expires_at = NULL WHERE token_expires_at <= ?");
    $stmt->execute([$now]);
}

expireToken();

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
