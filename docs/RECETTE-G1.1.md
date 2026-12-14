# G1.1 — premier lot métier local

## Périmètre et décision

Le 14/12/2026, après la recette HTTP locale et distante G0, un GO **conditionnel, local uniquement** a été proposé et accepté. Ce n'est pas un GO de production. Les mesures distantes portaient sur 17 invocations (0 erreur, CPU P50 6,38 ms, P90 82,58 ms, P99 115 ms) et ne valident pas le plafond CPU du cahier technique. Voir le registre G0. La configuration distante, les deux bases D1 et le Worker déjà verrouillé sont inchangés. Aucun déploiement du lot G1.1 n'est autorisé par ce document.

Ce lot apporte un parcours métier initial intégré, sans installation ni dépendance supplémentaire. Il réutilise React, React Router, Tailwind CSS, Hono, Better Auth, TypeScript, Drizzle et better-sqlite3 déjà verrouillés. La déclaration Drizzle et l'adaptateur D1 sont préparés ; les requêtes critiques sont paramétrées et protégées dans la migration SQL. Les bibliothèques UI complémentaires prévues restent approuvées, mais ne sont pas ajoutées à ce lot. Aucun remplacement de framework. La version npm/lockfile reste 0.1.1 pour préserver l'installation G0 ; G1.1 identifie le lot de développement.

## Fonctionnalités livrées dans le code

| Module | Périmètre initial |
|---|---|
| Chambres | Création, recherche, pagination, modification avec contrôle de révision, code unique, catégorie, étage, tarif entier en ariary, état opérationnel prêt/nettoyage/maintenance. |
| Clients | Création et modification, numéro de fiche automatique, recherche par nom/téléphone, détail et liste paginée des réservations du client. |
| Réservations | Création depuis une fiche client ; détail, consultation paginée, montant hébergement calculé, tarif figé, annulation future traçable. |
| Planning | Grille horizontale de sept nuits, navigation par date, 20 chambres par page, liens vers les réservations. |
| Sécurité | Sessions Better Auth existantes, API métier locale réservée à l'administrateur, origine contrôlée sur les écritures, validation Zod, requêtes paramétrées, audit en base. |

## Règles techniques et limites explicites

- Dates locales Indian/Antananarivo (UTC+3), horodatages UTC. Intervalle `[arrivée, départ)`, 1 à 366 nuits par réservation (limite technique initiale). Nouvelle réservation à partir d'aujourd'hui. Un tarif positif en ariary entiers est figé lors de la confirmation ; si le tarif a changé, la demande est refusée pour nouvelle confirmation.
- Les chambres en maintenance ne sont pas proposées pour une nouvelle réservation. Le changement d'état ne supprime pas les réservations existantes. La réservation n'est pas une preuve de présence physique.
- La migration `0002_g1.sql` impose une clé primaire `(room_id, night)` sur les nuits actives. Les déclencheurs créent nuits et audit dans la même instruction SQLite. En cas de chevauchement, aucun résidu. L'annulation libère les nuits, conserve l'historique et ajoute un audit. La même demande de création rejouée avec le même identifiant ne duplique pas la réservation. Les modifications de séjour et annulations après début de séjour sont différées jusqu'à validation des règles métier ; le statut actuel « en cours/terminée (dates) » est calculé selon les dates et non un check-in physique.
- Toutes les routes métier sont activées dans le runtime Node local seulement. Les rôles direction, réception, personnel ne sont pas encore ouverts (matrice métier à valider). Les écrans de connexion G0 et le contrat `/api/v1/health` sont conservés ; la session annonce explicitement si les modules sont actifs.
- Aucune donnée réelle. Les nombres de chambres par catégorie et certains tarifs/restrictions métier ne sont pas arbitrés. Le script optionnel `--fixtures` crée 20 chambres F-01 à F-20, deux catégories fictives, 3 clients fictifs et 3 séjours synthétiques sur la seule base locale G0 vide de données métier. Les valeurs des tarifs fictifs ne constituent pas le référentiel réel. Les pièces d'identité, les règles d'occupation physique/check-in/check-out, la modification des séjours, la matrice complète des permissions et les statistiques de fidélité restent à compléter dans G1 ; les avances/encaissements, soldes et historiques financiers relèvent de G2. Aucun montant financier manquant n'est remplacé par zéro.
- Le planning est un composant React sans licence Premium. La première version liste jusqu'à 50 chambres dans le sélecteur et l'indique si le référentiel dépasse ce seuil ; la cible initiale est de 20 chambres. Pas de synchronisation hors ligne multi-postes. Pas de génération PDF dans G1.1.
- Ne pas utiliser `drizzle push`, car les triggers constituent les invariants. Ne pas exécuter les anciens scripts de recette distante sur cette version avant préparation de la recette G1 dédiée.

## Installation locale et validation intégrée

Arrêter d'abord le serveur local. Extraire le complément G1.1 à la racine du projet existant ; ne pas effacer `.local`, `node_modules`, `.git`, le lockfile ou les scripts G0.

```powershell
node scripts/g1-check.mjs --fixtures
```

Cette commande vérifie les invariants G0, les règles G1 avec le vrai pilote installé et deux connexions SQLite concurrentes, le lint, les types, la recette HTTP G0/G1 et le build. Aucun `npm install`, `npm ci`, appel Cloudflare ou changement de lockfile. Après réussite, l'option explicite `--fixtures` sauvegarde la base locale via l'API de backup SQLite, applique la migration et charge le jeu fictif uniquement si aucun enregistrement métier n'existe. Sans cette option, les tests n'ouvrent pas la base locale de travail.

Après `G1.1-LOCAL-OK`, démarrer `npm.cmd start`, ouvrir `http://127.0.0.1:8787` et utiliser le compte administrateur fictif déjà créé à G0. Les tests ne nécessitent pas le mot de passe du compte utilisateur. Consulter `.local/g1-report.json`. La sauvegarde reste sous `.local/` (exclu de Git). Aucun envoi de secrets.

## État des vérifications à la livraison

- Exécutés dans l'environnement de préparation (Node.js 22.16.0, moteur SQLite de référence `node:sqlite`, pas le pilote Windows) : 9/9 tests SQL et de repositories G1 dont une vraie course à deux connexions SQLite ; 6/6 contrôles SQL de régression G0.
- La compilation/typecheck/lint avec les versions npm du projet et les tests HTTP réels G0/G1 restent à exécuter sur le poste Node 26 avec les dépendances installées. Le contrôle syntaxique TypeScript est distinct de ces preuves. Aucun résultat fictif de test navigateur, D1 ou CPU annoncé.
- À valider avant ouverture réelle : recette navigateur responsive (360/768/1440), D1 local et distant avec migration métier, charge et CPU, sauvegarde/restauration complète, matrice d'accès, limitation distribuée des tentatives de connexion, parcours métier G1 restants. Le lot n'est pas une version de production.
