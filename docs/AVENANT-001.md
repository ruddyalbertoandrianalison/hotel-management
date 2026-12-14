# Avenant technique 001 — environnement Node.js

Date : 14 décembre 2026. Version du socle : 0.1.1.

Décision : à la demande de l'utilisateur, remplacer l'exigence Node.js 24 LTS par Node.js 26 LTS, minimum 26.15.0, sans autoriser les versions majeures suivantes ni les préversions. La version 26.15.0 est déjà installée sur le poste de développement. La mise à jour ne concerne que le runtime Node.js et ses déclarations de types. Toutes les autres technologies, versions de dépendances directes, exigences métier, règles de gratuité et critères de recette sont conservés. Les versions exactes des dépendances restent candidates avant validation npm.

Références officielles :
- https://nodejs.org/en/blog/release/v26.15.0/
- https://nodejs.org/en/download/current
- https://developers.cloudflare.com/workers/wrangler/install-and-update/
- https://www.npmjs.com/package/@types/node/v/26.6.12

Le cahier technique V1.0 est conservé comme référence historique et complété par cet avenant. Le rapport de préparation 0.1.0 reste historique. L'installation complète, la compatibilité effective des dépendances et le GO G0 ne sont pas attestés par cet avenant.

Application : extraire le correctif dans C:\ en remplaçant les fichiers existants du dossier hotel-management. Puis lancer `npm.cmd run g0:check` dans ce dossier. Aucun service externe n'est créé ou déployé par cette commande. Le registre npm doit être accessible.
