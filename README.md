# Gestion hôtelière — dépôt G0, version 0.1.1

**Statut : socle de validation initial, non prêt pour production.** Aucun module métier n'est encore ouvert. La démo distante n'est pas publiée. Aucune carte, API payante ou abonnement nécessaire pour ces fichiers.

## Windows : démarrage du contrôle intégré

Ouvrir PowerShell dans le dossier extrait `hotel-management` (celui qui contient `package.json`). Exécuter :

```powershell
npm.cmd run g0:check
```

Le script contrôle Node.js 26 LTS (26.15.0 minimum), génère le lockfile au premier lancement, installe avec `npm ci`, produit un inventaire des licences déclarées dans le lockfile, exécute audit, lint, typecheck, build, contrôles SQL, intégration et compilation Worker à blanc. Il ne crée aucune ressource cloud, ne demande pas de carte et ne déploie pas. En cas d'erreur, ne pas utiliser `--force` ni `--legacy-peer-deps`. Transmettre `.local/g0-report.json` et les logs associés (ne pas transmettre les secrets ni identifiants).

Le premier accès npm exige Internet. Les dépendances ne sont pas incluses dans le ZIP. Node 26 LTS est obligatoire (26.15.0 minimum). La modification de version est actée dans `docs/AVENANT-001.md`. Wrangler récent annonce Windows 11 comme système Windows pris en charge ; le rapport signale un Windows antérieur. Ce point concerne le mode cloud, pas une autorisation de remplacer la stack. Les versions exactes proposées et le schéma Better Auth n'ont pas pu être installés ni compilés dans l'environnement de préparation : ils constituent des candidats à validation. Le lockfile n'est donc pas fabriqué. Après succès, initialiser le dépôt avec `git init` si nécessaire et conserver `package-lock.json` dans Git. Aucune publication automatique.

## Après réussite des contrôles locaux uniquement

```powershell
npm.cmd run demo:init
npm.cmd start
```

Ouvrir http://127.0.0.1:8787. Identifiants fictifs générés aléatoirement dans `.local/demo-credentials.json`. Ne pas partager ce fichier. `npm.cmd run dev` lance le mode de développement (URL http://127.0.0.1:5173). Ctrl+C arrête le serveur.

Pour les E2E (si le navigateur Playwright n'est pas installé, `npm.cmd exec -- playwright install chromium` télécharge Chromium gratuitement ; à lancer seulement à l'étape recette) : `npm.cmd run test:e2e`. Le dossier `.local` est exclu de Git. Aucun secret réel n'est livré.

## Déploiement distant

`worker:check` compile sans publier. Le fichier Wrangler contient un identifiant D1 factice et interdit les URL publiques. Aucune publication avant validation explicite du compte Free, des mesures d'authentification et de la recette D1. La création de compte/bases distantes n'est pas incluse. L'adaptateur D1 est un candidat de compilation, pas une preuve de fonctionnement. Le mode local ne dépend pas de Cloudflare. Le contrôle de fréquence Better Auth doit encore être validé en environnement distribué ; pas d'ouverture publique à ce stade.

## Références

- `docs/DECISIONS.md` : décisions et périmètre.
- `docs/RECETTE-G0.md` : registre d'acceptation, GO/NO-GO.
- `docs/RAPPORT-PREPARATION.txt` : résultats historiques de la préparation 0.1.0.
- Cahiers fonctionnel et technique : documents originaux distincts, non modifiés ; le runtime est mis à jour par l’avenant 001.

## Arborescence

`apps/web` (React), `apps/api` (Hono et auth), `packages/database` (SQLite, schéma), `packages/shared` (contrats), `migrations` (SQL), `tests`, `scripts`, `docs`. Les modules métier seront ajoutés après GO G0. Dépendances approuvées mais inutilisées à G0 non installées prématurément.

Licence des bibliothèques : vérifier les versions réellement résolues et leurs notices. Code propre à ce projet, aucune licence de redistribution imposée par ce livrable.
