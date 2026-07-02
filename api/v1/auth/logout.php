<?php
require_once __DIR__. '/../middleware.php';

$user = requireAuth(); // Il faut être connecté pour se déconnecter
revokeToken($user['id_user']);

echo json_encode(['status' => 'success', 'message' => 'Deconnecte']);
?>
