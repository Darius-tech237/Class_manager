<?php
require_once __DIR__. '/config.php'; // $pdo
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

$jour_fr = "Lundi";
$now = "09:00:00";
$annee = "2026-2027";


$sql = str_replace([':jour', ':now', ':annee'], [$pdo->quote($jour_fr), $pdo->quote($now), $pdo->quote($annee)], $sql);

$stmt = $pdo->prepare($sql);
 
$stmt->execute();

$salles = $stmt->fetchAll(PDO::FETCH_ASSOC);

echo json_encode($salles);
// pour veillez à ce que ce sois l'occupation la plus recente qui soit stocké dans type occupation
// foreach($salles as $salle){
//     $debut_cour = strtotime();
// }

// ?>