<?php
// CLASS_MANAGER/api/v1/salles/disponibles.php
require_once __DIR__. '/../../../config.php'; // $pdo
//require_once __DIR__. '/../middleware.php';

if ($_SERVER['REQUEST_METHOD']!== 'GET') { http_response_code(405); exit(); }

//requireAuth([1, 2, 3, 4]); // ADMIN, PROF, DELEGUE, ETUDIANT peuvent voir

header('Content-Type: application/json; charset=utf-8');


try {   
    global $pdo;

    //recupération des valeurs
    $jour_input = $_GET["jour"] ?? null;
    $heure_input = $_GET["heure"] ?? null;

    // les valeurs sur le moment
    $now = date('H:i:s', time() +3600);
    $today = date('l'); // Lundi, Mardi...
    $jours_fr = ['Monday'=>'Lundi','Tuesday'=>'Mardi','Wednesday'=>'Mercredi','Thursday'=>'Jeudi','Friday'=>'Vendredi','Saturday'=>'Samedi'];
    $jour_fr = $jours_fr[$today]?? $today;

    //validation des donnée passés par le Front
    if($jour_input !== null){
        if(!in_array($jour_input, $jours_fr)){
            json_error(400, "Paramètre 'jour' invalide. Valeurs valides: " . implode(", ", $jours_fr));
        }
        $jour_final = $jour_input;
    } else {
        $jour_final = $jour_fr; //on prend la valeur du jour actuel
    }

    if($heure_input !== null){
        if(!preg_match('/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/', $heure_input)) {
            json_error(400, "Paramètre 'heure' invalide. Format: HH:MM ou HH:MM:SS");
        }
        $heure_final = strlen($heure_input) == 5 ? $heure_input.":00" : $heure_input;
    } else {
        $heure_final = $now; // on prend la valeur de l'heure actuel
    }

    // Année académique actuelle
    $annee = date('Y').'-'.(date('Y')+1);

    $sql = "
    SELECT 
        s.id_salle,
        s.nom,
        s.capacite,
        s.campus,
        s.type,
        -- Sous-requête 1: Prochain cours de la salle aujourd'hui
        (
            SELECT TIME_FORMAT(MIN(e.heure_debut), '%H:%i')
            FROM emploi_temps_v2 e
            WHERE e.id_salle = s.id_salle 
                AND e.jour = :jour 
                AND e.annee_academique = :annee
                AND e.annule = 0
                AND e.heure_debut > :now
        ) AS prochain_cours_a,
        -- Sous-requête 2: Code matière du prochain cours
        (
            SELECT e.code_matiere
            FROM emploi_temps_v2 e
            WHERE e.id_salle = s.id_salle 
                AND e.jour = :jour
                AND e.annee_academique = :annee
                AND e.annule = 0
                AND e.heure_debut > :now
            ORDER BY e.heure_debut ASC
            LIMIT 1
        ) AS type_occupation, -- NOTE: donnera un cours mais sera potentiellement changé plus tard en reservation
        (
            SELECT TIME_FORMAT(MIN(r.heure_debut), '%H:%i')
            FROM reservation r
            WHERE r.id_salle = s.id_salle 
                AND r.jour = :jour 
                AND r.annee_academique = :annee
                AND r.statut = 'confirmer'
                AND r.heure_debut > :now
        ) AS prochaine_reservation_a
    FROM salle s
    WHERE s.actif = 1
        -- Condition: La salle n'est PAS occupée maintenant
        AND NOT EXISTS (
        SELECT 1 
        FROM emploi_temps_v2 e 
        WHERE e.id_salle = s.id_salle 
            AND e.jour = :jour 
            AND e.annee_academique = :annee
            AND e.annule = 0
            AND :now BETWEEN e.heure_debut AND e.heure_fin
        ) AND NOT EXISTS (
        SELECT 1 
        FROM reservation r 
        WHERE r.id_salle = s.id_salle 
            AND r.jour = :jour 
            AND r.annee_academique = :annee
            AND r.statut = 'confirmer'
            AND :now BETWEEN r.heure_debut AND r.heure_fin
        )
    ORDER BY s.campus, s.nom;
    ";

    $sql = str_replace(
        [':jour', ':now', ':annee'],
        [$pdo->quote($jour_final), $pdo->quote($heure_final), $pdo->quote($annee)],
        $sql
    );
    $stmt = $pdo->prepare($sql);
    $stmt->execute();

    $salles = $stmt->fetchAll(PDO::FETCH_ASSOC);
    // pour veillez à ce que ce sois l'occupation la plus recente qui soit stocké dans type occupation
    foreach($salles as $salle){
        if($salle['prochain_cours_a']){
            $debut_cour = strtotime( (strlen($salle['prochain_cours_a']) == 5)? $salle['prochain_cours_a'] . ':00' : $salle['prochain_cours_a']);
            if($salle['prochaine_reservation_a']){
                $debut_reservation = strtotime( (strlen($salle['prochaine_reservation_a']) == 5)? $salle['prochaine_reservation_a'] . ':00' : $salle['prochaine_reservation_a']);
                if($debut_cour > $debut_reservation){
                    $salle['prochain_cours_a'] = $salle['prochaine_reservation_a'];
                    $salle['type_occupation'] = "Réservation";
                }
            }
        } else {
            if($salle['prochaine_reservation_a']){
                $salle['prochain_cours_a'] = $salle['prochaine_reservation_a'];
                $salle['type_occupation'] = "Réservation";
            }
        }
        
    }

    echo json_encode([
        'status' => 'success', 
        'heure' => $heure_final, 
        'jour' => $jour_final,
        'data' => $salles
    ]);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Erreur serveur']);
}
?>
