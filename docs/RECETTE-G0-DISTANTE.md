# G0 — recette distante protégée

Statut : préparation, non exécutée sur Cloudflare. La recette locale `G0-WORKER-LOCAL-OK` est confirmée par le résultat transmis par l'utilisateur. Le registre G0 principal n'est pas clôturé.

## Portée et sécurité

- Exécuter depuis le dossier `C:\hotel-management`, avec les dépendances et le frontend compilé existants. Aucune installation npm, aucune modification du lockfile.
- Le lanceur demande une autorisation explicite avant toute modification distante. Confirmer uniquement si Workers Free est actif et que le Worker `hotel-management` est nouveau ou réservé à ce projet. La procédure crée ou met à jour ce Worker ; elle ne supprime pas d'autre ressource.
- Le Worker garde le nom définitif `hotel-management`. La configuration isolée de recette cible uniquement la base de test `hotel-demo` déjà créée, jamais `hotel-management-db`. Aucune nouvelle base. `wrangler.toml` reste inchangé, y compris son verrou public.
- La configuration isolée est créée sous `.local` (exclu de Git). La recette active `workers.dev` pour le Worker de recette mais refuse toutes les requêtes sans un secret aléatoire distinct, sur les pages, ressources statiques et API. Pas d'accès de démonstration public ni de comptes réels. `preview_urls` reste désactivé.
- Les secrets de test sont générés localement et transmis via `wrangler deploy --secrets-file`. Aucun mot de passe dans le dépôt, aucune réduction du hachage Better Auth. Deux comptes fictifs sont générés par le code Better Auth existant. Le script supprime les comptes et sessions qu'il a créés ; un nettoyage interrompu est signalé et sa commande de reprise figure dans le rapport. Aucun `DELETE` général.
- En fin de recette le Worker reste protégé, sans accès public normal, y compris en cas d'échec partiel du déploiement. Le secret de recette n'est pas conservé dans le dépôt. Ne pas ouvrir le Worker ni modifier sa protection manuellement. La configuration finale sera une étape distincte, soumise à validation.

## Lancement

```powershell
node scripts/g0-remote-check.mjs
```

Confirmer le sous-domaine proposé si correct et taper `OUI` seulement pour autoriser les opérations décrites. Aucun changement de forfait. Le rapport non secret est `.local/g0-remote-report.json` ; ne pas partager tout le dossier `.local`. Un échec de connexion ou de nettoyage n'est pas une réussite.

## Interprétation

- `G0-WORKER-REMOTE-HTTP-OK` : HTTP distant, HTTPS, refus sans secret, D1, authentification et RBAC validés par le lanceur ; nettoyage confirmé.
- `NO-GO-WORKER-REMOTE` : lire le stade et le diagnostic du rapport ; ne pas passer en production.
- `NO-GO-NETTOYAGE` : la commande de reprise ciblée est dans le rapport.

Le temps HTTP `wallMs` n'est pas le temps CPU. Dans Cloudflare, ouvrir Workers et Pages > `hotel-management` > Observabilité/Logs. Les événements d'invocation contiennent `$workers.cpuTimeMs` et `$workers.outcome`, et le rapport conserve les `cf-ray` pour retrouver les requêtes. Les deux connexions doivent être inspectées sans affaiblir le hachage, avec un plafond de 10 ms sur Free ; le cahier impose aussi une recette de charge (cible p95 CPU <= 8 ms). Ne pas conclure au GO général sur deux connexions. La limitation distribuée des tentatives, l'atomicité D1 des opérations métier, l'export/restauration, le fonctionnement hors ligne et les autres critères du registre `docs/RECETTE-G0.md` restent à traiter.

## Vérifications de préparation effectuées

- Lecture du dépôt ZIP fourni et du script de recette locale livré auparavant.
- Vérification des syntaxes JavaScript du lanceur et de la passerelle.
- 9 tests automatisés de la passerelle (secret absent/invalide, mauvaise taille, unicode, mauvais mode/hôte, transmission API et corps de requête, cache des assets, méthode interdite), réussis sous Node.js 22.16.0 dans l'environnement de préparation. Ce ne sont pas des tests de Cloudflare en ligne ni de Node 26 sur Windows.
- Références Cloudflare officielles : https://developers.cloudflare.com/workers/configuration/secrets/ ; https://developers.cloudflare.com/workers/runtime-apis/bindings/assets/ ; https://developers.cloudflare.com/workers/platform/limits/ ; https://developers.cloudflare.com/workers/observability/logs/workers-logs/ ; https://developers.cloudflare.com/d1/cli-commands/ .
