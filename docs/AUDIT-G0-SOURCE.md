# Audit G0 — état de référence 0.1.1

Archive fournie : `hotel-management-source.zip` ; commit exporté `d48be9d52eacc11d3b7b054febfda1f6fb38cb74`.

## Contrôles effectués

- Analyse du code source et de sa configuration, du schéma, des scripts, du lockfile et des tests.
- 25 dépendances directes : versions identiques à celles résolues au premier niveau du lockfile.
- 549 entrées de dépendances non liées par workspace : licences déclarées dans le lockfile. Certaines sont sous LGPL/MPL ; les obligations de distribution restent à examiner, notamment pour une future livraison commerciale. Le lockfile seul n'est pas une certification juridique.
- 6/6 précontrôles SQL indépendants réussis avec Node 22 et le moteur `node:sqlite` de référence. Cela ne constitue pas un nouveau test de l'adaptateur better-sqlite3 sur Windows, ni de D1 distant.
- Aucun secret opérationnel apparent dans l'examen ciblé ; les constantes de test ne sont pas des identifiants de production. Ne pas partager `.local`, `.env` ou `.dev.vars`.
- Le retour de l'utilisateur confirme le login local, le test d'intégration Vitest, la migration distante `0001_auth.sql`, les tables D1 distantes et le push GitHub. Le dépôt n'est pas accessible directement à l'assistant.

## Constats avant publication

- `wrangler.toml` lie bien `DB` à `hotel-management-db`. `workers_dev` et `preview_urls` sont désactivés. `BASE_URL` est encore une URL locale.
- `worker.ts` retourne 503 tant que `G0_ENABLE` n'est pas `local-validation`, ou si le secret et l'URL sont manquants. Ce verrou doit être conservé jusqu'à la validation.
- `init-demo.ts` provisionne uniquement SQLite local. Aucun compte distant n'est créé par la migration du schéma.
- Better Auth utilise un stockage mémoire pour la limitation des requêtes par défaut ; son efficacité distribuée doit être validée ou corrigée avant publication. Le hachage de mot de passe ne doit pas être affaibli pour respecter le quota CPU.
- Le chargeur SQLite local ne connaît que `0001_auth.sql` ; il devra prendre en charge les migrations successives avant l'introduction du prochain schéma.
- Il ne faut pas transformer la base distante principale en base de fixtures destructives.

## Lot livré : validation locale du runtime Worker

Le seul nouveau programme est `scripts/g0-worker-check.mjs`. Il utilise les dépendances déjà installées et le build existant. Il génère une configuration privée et une base D1 isolée dans `.local`, applique les migrations, crée deux comptes fictifs par l'API serveur Better Auth dans SQLite en mémoire, importe uniquement leurs lignes user/account (hachages, pas de mots de passe en clair) vers D1 local et lance `wrangler dev --local` sur une adresse loopback. Il vérifie le frontend, le health, les accès sans session, l'interdiction de l'inscription, le login, les rôles, le refus administrateur et la déconnexion pour les deux rôles. Il arrête son propre serveur et tente de supprimer son dossier temporaire. Le rapport `.local/g0-worker-report.json` indique les contrôles réellement réussis ; ne transmettre que ce rapport après vérification, pas le dossier privé complet.

Commande unique, depuis `C:\hotel-management` :

```powershell
node scripts/g0-worker-check.mjs
```

Aucun npm install, aucun changement de version, aucun déploiement, aucune modification de `wrangler.toml` ni de la base Cloudflare distante. Le script a été vérifié syntaxiquement, pas exécuté contre les dépendances verrouillées : Node 26 et ces dépendances ne sont pas installés dans l'environnement de préparation. La recette réelle se fait sur le poste de développement. Les durées HTTP ne sont pas le temps CPU de Cloudflare.

## Conditions restantes du GO G0

Compatibilité de l'authentification sur le runtime Worker, mesure CPU réelle du forfait Free, limitation distribuée des requêtes, recette D1 atomique et concurrence, export/restauration, contrôle des licences, fonctionnement hors ligne, recette E2E et charge. Le registre initial `docs/RECETTE-G0.md` reste la référence ; cet audit ne clôt pas G0.

Références :
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/d1/best-practices/local-development/
- https://developers.cloudflare.com/workers/local-development/environment-variables/
- https://better-auth.com/docs/concepts/rate-limit
