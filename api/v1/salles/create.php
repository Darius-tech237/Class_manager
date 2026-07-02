<?php
    require_once __DIR__ . "/../../../config.php";
    require_once __DIR__ . "/../middleware.php";

    requireAuth([1]);

    if($_SERVER["REQUEST_METHOD"] != "POST"){
        json_error(405, "method invalide, la bonne méthode est 'POST'");
        exit();
    }
    try {
        //donnée de la salle à inserer
        $snom = strtoupper($_POST["nom"]) ?? null;
        $scapacite = (int)$_POST["capacite"] ?? null;
        $campus = strtoupper($_POST["campus"]) ?? null;
        $type = $_POST["type"] ?? null;

        //validation des données
        if($snom or $scapacite or $campus or $type){
            if(!$snom){
                json_error(400, "Donnez le nom de la salle");
                exit();
            }
            if(!$scapacite){
                json_error(400, "Capacité invalide ou absente");
                exit();
            }
            if(!$campus || !in_array($campus, ['A', 'B', 'C'])){
                json_error(400, "Campus invalide");
                exit();
            }
            if(!$type){
                json_error(400, "type invalide");
                exit();
            }
        }

        // vérification préalable de l'existence de la salle
        $sql = "SELECT * FROM salle WHERE nom = :nom";
        $requete = $pdo->prepare($sql);
        $requete->execute([":nom" => $snom]);
        $salle = $requete->fetchAll();
        if(!$salle){
            $sql = "UPDATE salle SET `capacite` = :capacite,
                campus = :campus, `type` = :stype
                WHERE nom = :nom;";
            $requete = $pdo->prepare($sql);
            $reponse = $requete->execute([':capacite' => $scapacite, ':campus' => $campus,
                ':stype' => $type, ':nom' => $snom]);
            
        } else {
            $sql = "INSERT INTO salle(capacite, campus, type, nom) 
                VALUE (:capacite, :campus, :stype, :nom;)";
            $requete = $pdo->prepare($sql);
            $reponse = $requete->execute([':capacite' => $scapacite, ':campus' => $campus,
                ':stype' => $type, ':nom' => $snom]);
        }

        if(!$reponse){
            json_error(500, "Echec de l'insertion de la salle");
        }

        echo json_encode([
            'statut' => 'success',
            "message" => "salle $snom inséré avec success",
        ]);
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => 'Erreur serveur']);
    }
        
?>