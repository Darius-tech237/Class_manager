<?php
// CLASS_MANAGER/api/v1/auth/me.php
require_once __DIR__. '/../middleware.php'; // 1 dossier en arrière

// 1. Le middleware vérifie le token et renvoie l'user
$user = requireAuth(); // Pas de roles = tout user connecté

// 2. Renvoie ses infos
http_response_code(200);
echo json_encode([
    'status' => 'success',
    'data' => $user
], JSON_UNESCAPED_UNICODE);
?>
