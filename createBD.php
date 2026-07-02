<?php
    $serveur = "campushost";
    $user = "root";
    $mdp = "";

    try{
        $connexion = new PDO("mysql:host=$serveur", $user, $mdp, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    } catch (PDOException $e) {
        die("Erreur lors de la connexion au serveur " . $e->getMessage());
    }

    echo "Connection au serveur effectué avec succès debut de la creation de la BD\n";

    $sql_createDB = "
        -- ============================================
        -- BD CAMPUS RESA SALLES - AUTO CONFIRMATION
        -- ============================================

        SET NAMES utf8mb4;
        SET FOREIGN_KEY_CHECKS = 0;

        DROP DATABASE IF EXISTS campus_resa;
        CREATE DATABASE campus_resa CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
        USE campus_resa;

        SET FOREIGN_KEY_CHECKS = 1;

        -- 1. TABLE ROLE
        CREATE TABLE role (
            id_role TINYINT PRIMARY KEY AUTO_INCREMENT,
            libelle VARCHAR(20) NOT NULL UNIQUE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

        -- 2. TABLE UTILISATEUR
        CREATE TABLE utilisateur (
            id_user INT PRIMARY KEY AUTO_INCREMENT,
            nom VARCHAR(100) NOT NULL,
            prenom VARCHAR(100) NOT NULL,
            email VARCHAR(255) NOT NULL UNIQUE,
            password_hash VARCHAR(255) NOT NULL,
            matricule VARCHAR(50) UNIQUE,
            id_role TINYINT NOT NULL,
            date_inscription DATETIME DEFAULT CURRENT_TIMESTAMP,
            actif BOOLEAN DEFAULT TRUE,
            api_token VARCHAR(64) NULL,
            token_expires_at DATETIME NULL,
            FOREIGN KEY (id_role) REFERENCES role(id_role) ON DELETE RESTRICT,
            INDEX idx_email (email)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

        -- 3. TABLE CRENEAU : Horaires fixes du campus
        CREATE TABLE creneau (
            id_creneau TINYINT PRIMARY KEY AUTO_INCREMENT,
            libelle VARCHAR(20) NOT NULL,
            heure_debut TIME NOT NULL,
            heure_fin TIME NOT NULL,
            CHECK (heure_fin > heure_debut)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

        -- 4. TABLE SALLE
        CREATE TABLE salle (
            id_salle INT PRIMARY KEY AUTO_INCREMENT,
            nom VARCHAR(100) NOT NULL,
            capacite INT NOT NULL CHECK (capacite > 0),
            campus ENUM('A', 'B', 'C') NOT NULL,
            type ENUM('Amphi', 'Labo', 'Salle etude', 'Salle reunion') NOT NULL,
            actif BOOLEAN DEFAULT TRUE,
            INDEX idx_type_capacite (type, capacite)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

        -- planing officiel, priorité absolu
        CREATE TABLE emploi_temps_v2 (
            id_emploi INT AUTO_INCREMENT PRIMARY KEY,
            id_salle INT NOT NULL,
            enseignant VARCHAR(40) NOT NULL,
            jour ENUM('Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi') NOT NULL,
            heure_debut TIME NOT NULL,
            heure_fin TIME NOT NULL,
            semestre ENUM( '1', '2') DEFAULT 1 NOT NULL,
            annee_academique CHAR(9) DEFAULT '2026-2027' NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            -- contrainte: fin > debut
            CONSTRAINT chk_heures CHECK (heure_fin > heure_debut),
            INDEX idx_salle_jour(id_salle, jour, heure_debut),
            INDEX idx_prof_jour(enseignant, jour, heure_debut),
            
            FOREIGN KEY (id_salle) REFERENCES salle(id_salle) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

        -- 6. TABLE RESERVATION : Auto confirmée si dispo
        CREATE TABLE reservation (
            id_resa INT PRIMARY KEY AUTO_INCREMENT,
            id_user INT NOT NULL,
            id_salle INT NOT NULL,
            jour ENUM('Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi') NOT NULL,
            heure_debut TIME NOT NULL,
            heure_fin TIME NOT NULL,
            semestre ENUM( '1', '2') DEFAULT 1 NOT NULL,
            motif ENUM('cours_hors_prog', 'TD_hors_prog', 'etude_groupe', 'CC', 'autre') NOT NULL,
            statut ENUM('confirmée', 'annulée', 'terminée', 'no_show') DEFAULT 'confirmée',
            date_creation DATETIME DEFAULT CURRENT_TIMESTAMP,
            commentaire TEXT,
            FOREIGN KEY (id_user) REFERENCES utilisateur(id_user) ON DELETE CASCADE,
            FOREIGN KEY (id_salle) REFERENCES salle(id_salle) ON DELETE RESTRICT,
            CHECK (heure_fin > heure_debut),
            INDEX idx_salle_jour_debut (id_salle, jour, heure_debut),
            INDEX idx_user_jour (id_user, jour),
            UNIQUE KEY uk_salle_jour_creneau (id_salle, jour, heure_debut, statut)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

        -- 7. TABLE SIGNALEMENT : Pour libérer salle si cours finit tôt
        CREATE TABLE signalement (
            id_signal INT PRIMARY KEY AUTO_INCREMENT,
            id_user INT NOT NULL,
            id_salle INT NOT NULL,
            id_emploi INT NOT
            message TEXT,
            date_signal DATETIME DEFAULT CURRENT_TIMESTAMP,
            statut_signal ENUM('traité', 'rejeté') DEFAULT 'traité',
            FOREIGN KEY (id_user) REFERENCES utilisateur(id_user) ON DELETE CASCADE,
            FOREIGN KEY (id_salle) REFERENCES salle(id_salle) ON DELETE CASCADE,
            FOREIGN KEY (id_emploi) REFERENCES emploi_temps_v2(id_emploi) ON DELETE RESTRICT,
            INDEX idx_salle_jour (id_salle, date_jour)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        
        -- ============================================
        -- VUES UTILES
        -- ============================================

        -- Vue qui fusionne cours + réservations pour affichage grille
        CREATE VIEW vue_occupation AS
        SELECT 
            e.id_salle, e.jour, 
            e.heure_debut, e.heure_fin, 
            e.code_matiere AS libelle, 'cours' AS type_occupation,
            e.annee_academique
        FROM emploi_temps_v2 e WHERE e.annule = FALSE
        UNION ALL
        SELECT 
            r.id_salle, r.jour,
            r.heure_debut, r.heure_fin,
            r.motif AS libelle, 'reservation' AS type_occupation,
            r.annee_academique
        FROM reservation r WHERE r.statut = 'confirmée';

        -- Vue salles libres sur un créneau donné
        CREATE VIEW vue_salles_operationnel AS
        SELECT s.id_salle, s.nom, s.capacite, s.batiment, s.type
        FROM salle s WHERE s.actif = TRUE;

        -- Vue emploi de temps générale
        CREATE OR REPLACE VIEW vue_emploi_temps_general AS
        SELECT 
            s.nom AS salle,                                   -- Nom de la salle
            DATE_FORMAT(e.date_jour, '%W') AS jour,                     -- Le jour du cours
            e.date_jour AS date_complete,                              -- Le jour du cours
            CONCAT(e.code_matiere, ' - ', e.enseignant) AS cours, -- Ex: MAT201 - Dr. Nkou
            e.filiere AS filiere,                             -- Ex: GI L2
            CONCAT(TIME_FORMAT(c.heure_debut, '%Hh%i'), ' - ', TIME_FORMAT(c.heure_fin, '%Hh%i')) AS horaire -- Ex: 08h00 - 09h00
        FROM emploi_temps e
        JOIN salle s ON e.id_salle = s.id_salle               -- On récupère le nom de la salle
        JOIN creneau c ON e.id_creneau = c.id_creneau         -- On récupère les heures
        WHERE e.annule = 0                                    -- On n’affiche pas les cours annulés
        ORDER BY s.nom ASC, e.date_jour ASC, c.heure_debut ASC; -- Tri: Salle > Jour > Heure

    ";
    // script  de création de la base de donnée entière

    // try {
    //     $requete = $connexion->prepare($sql);
    //     $requete->execute();
    // } catch (PDOException $e) {
    //     die("désolé erreur lors de la creation de la base de donnée" . $e->getMessage());
    // }
    // echo 'base de donné créé avec succès';

    //insertion des données de test
    $sql_insert_test_data = "
        -- =============================================
        -- 1. NETTOYAGE TEST : Vider pour éviter les doublons
        -- =============================================
        SET FOREIGN_KEY_CHECKS = 0;
        TRUNCATE TABLE emploi_temps;
        TRUNCATE TABLE salle;
        SET FOREIGN_KEY_CHECKS = 1;

        -- =============================================
        -- 2. DONNEES SALLE DE TEST 
        -- =============================================
        INSERT INTO `salle` (`nom`, `capacite`, `campus`, `type`, `actif`, `necessiteValidation`) VALUES
        ('A101', 60, 'A', 'Salle etude', 1, 0),
        ('A203', 80, 'A', 'Labo', 1, 1),
        ('Amphi 500', 500, 'A', 'Amphi', 1, 0);

        -- =============================================
        -- 3. EMPLOI DU TEMPS OFFICIEL DE BASE : GI L2
        -- Semestre: 05/05/2026 au 09/05/2026
        -- Principe: 1 ligne par cours = Version 'date_jour' explosée
        -- =============================================
        INSERT INTO `emploi_temps` 
        (`id_salle`, `date_jour`, `id_creneau`, `date_debut`, `date_fin`, `code_matiere`, `enseignant`, `filiere`, `annule`) 
        VALUES

        -- Lundi 05/05/2026 -> Salle A101
        (1, '2026-05-05', 3, '2026-05-05 08:00:00', '2026-05-05 09:00:00', 'MAT201', 'Dr. Nkou', 'GI L2', 0), -- C3: 08h-09h
        (1, '2026-05-05', 4, '2026-05-05 09:00:00', '2026-05-05 10:00:00', 'MAT201', 'Dr. Nkou', 'GI L2', 0), -- C4: 09h-10h TD
        (1, '2026-05-05', 6, '2026-05-05 11:00:00', '2026-05-05 12:00:00', 'INFO203', 'Pr. Momo', 'GI L2', 0), -- C6: 11h-12h

        -- Mardi 06/05/2026 -> Labo A203
        (2, '2026-05-06', 5, '2026-05-06 10:00:00', '2026-05-06 11:00:00', 'INFO203', 'Pr. Momo', 'GI L2', 0), -- C5: 10h-11h TP
        (2, '2026-05-06', 6, '2026-05-06 11:00:00', '2026-05-06 12:00:00', 'INFO203', 'Pr. Momo', 'GI L2', 0), -- C6: 11h-12h TP

        -- Mercredi 07/05/2026 -> Amphi 500
        (3, '2026-05-07', 8, '2026-05-07 13:00:00', '2026-05-07 14:00:00', 'ECO201', 'Dr. Biya', 'GI L2', 0), -- C8: 13h-14h
        (3, '2026-05-07', 9, '2026-05-07 14:00:00', '2026-05-07 15:00:00', 'ECO201', 'Dr. Biya', 'GI L2', 0), -- C9: 14h-15h

        -- Jeudi 08/05/2026 -> Salle A101
        (1, '2026-05-08', 3, '2026-05-08 08:00:00', '2026-05-08 09:00:00', 'PHY201', 'Pr. Eto', 'GI L2', 0), -- C3: 08h-09h
        (1, '2026-05-08', 4, '2026-05-08 09:00:00', '2026-05-08 10:00:00', 'PHY201', 'Pr. Eto', 'GI L2', 0), -- C4: 09h-10h

        -- Vendredi 09/05/2026 -> Salle A101, avec 1 annulation test
        (1, '2026-05-09', 5, '2026-05-09 10:00:00', '2026-05-09 11:00:00', 'ANG201', 'Mr. Smith', 'GI L2', 1); -- C5: 10h-11h ANULE

    ";
    try {
        $requete = $connexion->prepare($sql_insert_test_data);
        $requete->execute();
    } catch (PDOException $e) {
        die("Erreur lors de l'insertion des donnée de test" . $e->getMessage());
    }

    echo "insertion des donnée reussi"
?>