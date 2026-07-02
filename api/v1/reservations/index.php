<?php

require_once __DIR__."/../middleware.php";
require_once __DIR__. '/../../../config.php';

/**
 * @param int $code
 * @param array $data
 */
function json_response($code, $data) {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit();
}
requireAuth([1, 2, 3]); 
// TODO: Récupérer id_user depuis JWT. En test on le prend en POST
$input = $_POST;

if ($_SERVER['REQUEST_METHOD']!== 'POST') json_response(405, ['message' => 'Méthode non autorisée']);

$required = ['id_user', 'id_salle', 'jour', 'heure_debut', 'heure_fin', 'semestre', 'annee_academique', 'motif'];
foreach ($required as $field) {
    if (empty($input[$field])) json_response(400, ['message' => "Le champ $field est requis"]);
}

// 1. Validation format heure HH:MM:SS
if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/', $input['heure_debut']) ||
   !preg_match('/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/', $input['heure_fin'])) {
    json_response(400, ['message' => 'Format heure invalide. HH:MM ou HH:MM:SS']);
}
if ($input['heure_debut'] >= $input['heure_fin']) {
    json_response(400, ['message' => 'heure_fin doit être > heure_debut']);
}

// Normalise HH:MM -> HH:MM:SS
$h_debut = strlen($input['heure_debut']) === 5? $input['heure_debut'].':00' : $input['heure_debut'];
$h_fin = strlen($input['heure_fin']) === 5? $input['heure_fin'].':00' : $input['heure_fin'];

try {
    $pdo->beginTransaction(); // Transaction pour éviter les race conditions

    $params = [$input['id_salle'], $input['jour'], $h_fin, $h_debut, $input['semestre'], $input['annee_academique']];

    // 2. CHECK 1: Conflit avec Emploi de temps = Cours programmé
    $sql_cours = "
        SELECT id_emploi as id, 'cours' as type, enseignant, code_matiere, filiere, heure_debut, heure_fin
        FROM emploi_de_temps
        WHERE id_salle =? AND jour =? AND annule = 0
          AND heure_debut <? AND heure_fin >?
          AND semestre =? AND annee_academique =?
        LIMIT 1
    ";
    $stmt = $pdo->prepare($sql_cours);
    $stmt->execute($params);
    if ($conflit = $stmt->fetch(PDO::FETCH_ASSOC)) {
        $pdo->rollBack();
        json_response(409, [
            'message' => 'Conflit: Salle occupée par un cours',
            'conflit' => $conflit
        ]);
    }

    // 3. CHECK 2: Conflit avec autre Reservation confirmée
    $sql_resa = "
        SELECT id_resa as id, 'reservation' as type, id_user, motif, statut, heure_debut, heure_fin, commentaire
        FROM reservation
        WHERE id_salle =? AND jour =? AND statut = 'confirmée'
          AND heure_debut <? AND heure_fin >?
          AND semestre =? AND annee_academique =?
        LIMIT 1
    ";
    $stmt = $pdo->prepare($sql_resa);
    $stmt->execute($params);
    if ($conflit = $stmt->fetch(PDO::FETCH_ASSOC)) {
        $pdo->rollBack();
        json_response(409, [
            'message' => 'Conflit: Salle déjà réservée',
            'conflit' => $conflit
        ]);
    }

    // 4. Pas de conflit -> On insert
    $statut = 'confirmée'; // Mets 'en_attente' si necessiteValidation=1
    // Check si la salle nécessite validation
    $stmt = $pdo->prepare("SELECT necessiteValidation FROM salle WHERE id_salle =?");
    $stmt->execute([$input['id_salle']]);
    if ($stmt->fetchColumn() == 1) {
        $statut = 'en_attente';
    }

    $stmt = $pdo->prepare("
        INSERT INTO reservation (id_user, id_salle, jour, heure_debut, heure_fin, semestre, motif, statut, date_creation, commentaire, annee_academique)
        VALUES (?,?, NOW(),?,?)
    ");
    $stmt->execute([
        $input['id_user'], $input['id_salle'], $input['jour'], $h_debut, $h_fin,
        $input['semestre'], $input['motif'], $statut, $input['commentaire']?? null, $input['annee_academique']
    ]);

    $pdo->commit();
    json_response(201, [
        'message' => 'Réservation créée',
        'id_resa' => $pdo->lastInsertId(),
        'statut' => $statut
    ]);

} catch (PDOException $e) {
    $pdo->rollBack();
    error_log($e->getMessage());
    json_response(500, ['message' => 'Erreur serveur BDD']);
}
