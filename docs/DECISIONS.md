# Décisions d’architecture — 001

- Source normative : cahier technique V1.0 du 14/12/2026, chapitres 2 à 8, complétés par `AVENANT-001.md` ; le cahier fonctionnel est conservé à part, inchangé.
- TypeScript unique, monorepo npm, React + React Router, Vite, Tailwind, Hono, SQLite/Drizzle et Better Auth. Node.js 26 LTS (26.15.0 minimum). D1 uniquement via adaptateur.
- G0 : prototype isolé, sans données réelles. Pas d'écrans métier ni de mutation financière accessible par HTTP. Le schéma métier de preuve est dans les fixtures et n'est pas le schéma final.
- Les dépendances directes nécessaires à G0 sont proposées avec versions exactes. Le lockfile ne peut être généré que par npm en ligne et sera figé après recette. Les autres dépendances approuvées (shadcn/ui, Lucide, TanStack, React Hook Form, Recharts, jsPDF/AutoTable et ExcelJS) seront intégrées et verrouillées au lot concerné, avant écriture des fonctionnalités qui les utilisent.
- Les imports de pilotes sont isolés dans les compositions Node/D1. Les routes et l'authentification sont partagées. Aucune réduction du hachage de mot de passe pour satisfaire le CPU.
- Le serveur local écoute uniquement sur 127.0.0.1. Aucune inscription publique. Provisionnement fictif via CLI. Le contrôle de rôle G0 est une preuve minimale, pas la matrice métier finale.
- Le Worker est désactivé pour le déploiement public (workers_dev et preview_urls false). Son binding D1 est un identifiant factice. Aucun compte ni service n'est créé par les scripts.
- Le calcul de capacité, la numérotation réelle et les tarifs demeurent à confirmer avant saisie des données réelles. Ne pas arbitrer les contradictions du cahier fonctionnel.
