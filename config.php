<?php
// config.php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *'); //NOTE: Dev only. En prod, mets l’URL du Front
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { // Pour le preflight CORS du Front
    http_response_code(200);
    exit();
}

// --- CONSTANTES ---
define('JWT_EXPIRATION', 3600);
define('ROLES', [null, "admin", "professeur", "delegue", "etudiant"]); // les roles indexés par id_role

$host = 'campushost';
$db   = 'campus_resa'; 
$user = 'root';
$pass = '';
$charset = 'utf8mb4';

$options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
    PDO::MYSQL_ATTR_INIT_COMMAND => "SET lc_time_names = 'fr_FR'"
];

try {
    $pdo = new PDO("mysql:host=$host;dbname=$db;charset=$charset", $user, $pass, $options);
} catch (\PDOException $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Echec de la connexion à la base de donnée']);
    exit();
}
?>
