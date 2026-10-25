# Documentation des APIs - Campus Réservations

## Authentification

### POST `/api/v1/auth/login.php`

- Description: Authentifie un utilisateur avec email ou matricule + mot de passe.
- Content-Type: `application/json`
- Requête:
  - `login` (string, requis): email ou matricule
  - `password` (string, requis)
- Réponse 200:
  ```json
  {
    "status": "success",
    "data": {
      "access_token": "...",
      "token_type": "Bearer",
      "expires_in": 3600,
      "user": {
        "id_user": 1,
        "nom": "Prenom",
        "prenom": "Nom",
        "role_id": 4,
        "email": "user@univ.cm"
      }
    }
  }
  ```
- Erreurs principales:
  - 400: `Champs login et password requis`
  - 401: `Identifiants invalides ou compte inactif`
  - 500: `Erreur serveur`

---

### POST `/api/v1/auth/register.php`

- Description: Crée un nouvel utilisateur et retourne un token.
- Content-Type: `application/json`
- Requête:
  - `nom` (string, requis)
  - `prenom` (string, requis)
  - `matricule` (string, requis)
  - `email` (string, requis)
  - `password` (string, requis, min 8 caractères)
- Réponse 201:
  ```json
  {
    "status": "success",
    "message": "Utilisateur créé",
    "token": "...",
    "user": {
      "id": 4,
      "nom": "Test",
      "prenom": "User",
      "email": "test.user@example.com",
      "matricule": "20240001",
      "role": "etudiant"
    }
  }
  ```
- Erreurs principales:
  - 400: champs manquants, email invalide, mot de passe trop court
  - 409: `Email ou matricule déjà utilisé`
  - 500: `Erreur serveur BDD`

---

### GET `/api/v1/auth/me.php`

- Description: Récupère les informations de l’utilisateur connecté.
- En-tête requis:
  - `Authorization: Bearer <token>`
- Réponse 200:
  ```json
  {
    "status": "success",
    "data": {
      "id_user": 4,
      "nom": "User",
      "prenom": "Test",
      "email": "test.user@example.com",
      "id_role": 4
    }
  }
  ```
- Erreurs principales:
  - 401/403: token manquant, invalide ou rôle insuffisant

---

### POST `/api/v1/auth/logout.php`

- Description: Déconnecte l’utilisateur en invalidant le token.
- En-tête requis:
  - `Authorization: Bearer <token>`
- Réponse 200:
  ```json
  { "status": "success", "message": "Deconnecte" }
  ```

---

## Recherche de salles libres

### GET `/api/v1/salles/disponibles.php`

- Description: Retourne les salles non occupées à un moment donné.
- Paramètres query string:
  - `jour` (string, optionnel): `Lundi`, `Mardi`, `Mercredi`, `Jeudi`, `Vendredi`, `Samedi`
  - `heure` (string, optionnel): format `HH:MM` ou `HH:MM:SS`
- Réponse 200:
  ```json
  {
    "status": "success",
    "heure": "08:00:00",
    "jour": "Lundi",
    "data": [
      {
        "id_salle": 1,
        "nom": "A101",
        "capacite": 60,
        "campus": "A",
        "type": "Salle",
        "prochain_cours_a": "10:00",
        "type_occupation": "cours",
        "prochaine_reservation_a": null
      }
    ]
  }
  ```
- Erreurs principales:
  - 400: jour ou heure au mauvais format
  - 500: erreur serveur

---

## Réservation

### POST `/api/v1/reservations/index.php`

- Description: Crée une réservation si la salle est disponible.
- En-tête requis:
  - `Authorization: Bearer <token>`
- Content-Type: `application/json`
- Requête:
  - `id_salle` (int, requis)
  - `jour` (string, requis): `Lundi`...`Samedi`
  - `heure_debut` (string, requis): `HH:MM` ou `HH:MM:SS`
  - `heure_fin` (string, requis): `HH:MM` ou `HH:MM:SS`
  - `semestre` (string, requis): `1` ou `2`
  - `motif` (string, requis): `cours_hors_prog`, `TD_hors_prog`, `etude_groupe`, `CC`, `autre`
  - `commentaire` (string, optionnel)
  - `annee_academique` (string, optionnel)
- Réponse 201:
  ```json
  {
    "message": "Réservation créée",
    "id_resa": 10,
    "statut": "confirmée"
  }
  ```
- Erreurs principales:
  - 400: champ manquant, format horaire invalide, heure_fin <= heure_debut, jour/motif/semestre invalides
  - 409: conflit avec un cours ou une réservation confirmée
  - 500: erreur serveur BDD

---

## Planning (optionnel)

### GET `/api/v1/planning.php`

- `?action=filieres`: retourne les filières distinctes ayant des cours actifs pour l'année académique courante.
- `?action=salles`: retourne les salles actives disponibles pour le filtre de planning.
- Pour consulter un planning, fournir exactement l'un des paramètres `filiere` ou `salle_id`, avec:
  - `debut` (string, requis): format `YYYY-MM-DD`
  - `fin` (string, requis): format `YYYY-MM-DD`
- `salle_id` est l'identifiant numérique de la salle.
- Réponse 200:
  ```json
  {
    "status": "success",
    "meta": {
      "filiere": "GI L2",
      "semaine": "2026-05-05 -> 2026-05-09",
      "total_cours": 8
    },
    "data": [
      {
        "salle": "A101",
        "jour": "Lundi",
        "date": "2026-05-05",
        "cours": "MAT201 - Dr. Nkou",
        "horaire": "08h00 - 09h00",
        "filiere": "GI L2"
      }
    ]
  }
  ```
- Erreurs principales:
  - 400: paramètres manquants ou date invalide
  - 500: erreur serveur

### POST `/api/v1/planning-admin.php`

- Description: Consulte les options et le planning complet, prévisualise un import CSV/XLSX ou enregistre des cours dans le planning officiel. Réservé à l’administrateur (`role_id = 1`).
- En-tête requis: `Authorization: Bearer <token>`
- Options pour la page imprimable: `application/json` avec `{"action":"options"}` retourne les années, salles et filières disponibles. Pour afficher un planning, envoyer `{"action":"list","type":"filiere","filter":"GI L2","annee_academique":"2026-2027"}`; `type` vaut `filiere` ou `salle` (dans ce cas, `filter` est l’identifiant de salle). La réponse contient tous les cours actifs de l’année, avec les deux semestres.
- Prévisualisation: `multipart/form-data` avec `action=preview` et `file`.
- Enregistrement: `application/json` avec:
  ```json
  {
    "action": "commit",
    "rows": [{
      "id_salle": 1,
      "code_matiere": "MAT201",
      "enseignant": "Dr. Nkou",
      "filiere": "GI L2",
      "jour": "Lundi",
      "heure_debut": "08:00",
      "heure_fin": "10:00",
      "semestre": "1",
      "annee_academique": "2026-2027"
    }],
    "resolutions": { "0": "replace" }
  }
  ```
- Les fichiers CSV et XLSX (première feuille) doivent avoir les en-têtes `id_salle, code_matiere, enseignant, filiere, jour, heure_debut, heure_fin, semestre, annee_academique`. Taille maximale : 5 Mo; 500 cours par opération.
- La prévisualisation identifie les chevauchements dans une même salle, un même jour, semestre et année académique. Pour chaque ligne en conflit, `resolutions` accepte `ignore` ou `replace`; remplacer annule les cours actifs qui chevauchent puis enregistre la nouvelle ligne. L’annulation de toute l’opération se fait avant l’envoi de l’enregistrement.
- Erreurs principales:
  - 400: données ou fichier invalide
  - 401/403: authentification absente ou rôle insuffisant
  - 409: conflit non résolu ou conflit apparu depuis la prévisualisation
  - 500: erreur serveur

---

## Notes importantes

- Les routes de réservation et `me.php` requièrent un token Bearer valide.
- Le token est stocké en base `utilisateur.api_token` avec expiration `token_expires_at`.
- La table `salle` peut contenir un champ `necessiteValidation` pour passer la réservation en statut `en_attente`.
- Les horaires sont comparés avec des `TIME` SQL et les conflits sont vérifiés sur les intervalles.

---

## Suggestions d’interfaces supplémentaires

1. **Mon espace / Mes réservations**
   - Liste des réservations de l’utilisateur
   - Statut: confirmée / en_attente / annulée / terminée / no_show
   - Bouton d’annulation si possible

2. **Détail de salle**
   - Fiche salle avec capacité, type, campus
   - Historique des prochaines occupations et réservations

3. **Tableau de bord professeur / délégué**
   - Résumé des réservations actives
   - Gestion des validations de salles nécessitant approbation

4. **Recherche avancée**
   - Filtrer par type de salle, campus, capacité minimale
   - Sélection de créneaux et vue calendrier
