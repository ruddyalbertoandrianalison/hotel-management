# Règles de développement

1. Respecter les cahiers fonctionnel et technique V1.0 et son avenant 001 (Node.js 26 LTS). Ne jamais corriger silencieusement une exigence métier ambiguë ni citer le nom de l'établissement.
2. TypeScript unique, React/React Router/Vite/Tailwind, Hono, Better Auth, Drizzle/SQLite, adaptateur D1. Aucun changement de stack sans accord écrit. Pas d'API payante, abonnement, essai temporaire ni carte bancaire obligatoire.
3. G0 avant G1. Ne pas créer d'écrans métier massivement avant le GO documenté dans docs/RECETTE-G0.md. Ne pas présenter un test simulé comme un déploiement réel.
4. Utiliser des dépendances stables, vérifier licences et compatibilité, conserver le lockfile. Ne pas forcer les peer dependencies. Documenter tout échec.
5. Séparer interface, API, services et persistance. Toute opération sensible doit être contrôlée côté serveur ; contraintes SQL et transactions atomiques ; pas de sécurité affaiblie pour respecter un quota.
6. Données fictives seulement à G0 ; secrets hors dépôt. Aucune publication, création de service externe ni upgrade sans accord explicite.
7. Chaque lot comporte code, tests reproductibles, rapport de résultats réels et documentation. Ne pas modifier d'autres modules hors périmètre.
