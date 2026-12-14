# Registre de recette G0 — 0.1.1 (non validé)

| ID | État initial | Preuve requise |
|---|---|---|
| G0-01 | Ouvert | npm ci Windows + inventaire licences + audit + build/lint/types |
| G0-02 | Non exécuté | Workers Free réel sans carte, HTTPS et D1 |
| G0-03 | Code de preuve livré, non exécuté | Connexion, déconnexion, révocation, RBAC, CPU réel ≤ 10 ms sans affaiblissement |
| G0-04 | Précontrôle SQL seulement | SQLite via pilote approuvé, D1, batch atomique, BLOB, export |
| G0-05 | Contraintes SQL précontrôlées | Concurrence réelle, idempotence fonctionnelle, stock et rollback |
| G0-06 | Non exécuté | Export/restauration et contrôles de cohérence |
| G0-07 | Non exécuté | Parcours hors connexion Internet après installation |
| G0-08 | Scénarios préparés | Vitest, Playwright, charge 20 chambres / 10 000 réservations / 10 utilisateurs, p95 ≤ 1 s, CPU cible p95 ≤ 8 ms |

Le test SQL indépendant (G0_SQL_REFERENCE=1) utilise node:sqlite seulement comme moteur de contrôle, pas comme pilote de l'application. Le contrôle normal utilise better-sqlite3. Il ne prouve ni une requête concurrente ni D1. Aucun GO général à ce stade. Les critères du cahier technique V1.0 restent inchangés, hors mise à jour de la branche Node.js par l’avenant 001. G0-01 doit être exécuté sous Node 26 LTS.

## Point de passage — 14/12/2026

Sur la base des journaux transmis par l'utilisateur : installation/build et test HTTP Node local réussis ; Worker et D1 local réussis ; recette HTTP distante protégée réussie avec authentification et RBAC administrateur/réception, nettoyage des comptes fictifs confirmé. Git local et premier push GitHub confirmés. La base de test est distincte de la base principale ; le Worker de recette reste verrouillé.

Mesures Cloudflare transmises : 17 invocations, zéro erreur, CPU P50 6,38 ms, P90 82,58 ms, P99 115 ms ; échantillon limité, marge CPU non validée. G0-03 (CPU), G0-04 (portabilité complète), G0-05 (concurrence et invariants métier), G0-06 (restauration), G0-07 (hors connexion), G0-08 (charge et navigateur) restent ouverts selon les critères du cahier technique. G0-01 : audit/inventaire complet des licences transitives à confirmer.

Décision acceptée : **GO conditionnel pour G1 local uniquement**, pas de GO général ni de publication de données réelles. Conserver les exigences initiales, le forfait gratuit et la protection distante ; réexaminer les preuves restantes avant une mise en production. Voir `RECETTE-G1.1.md`.
