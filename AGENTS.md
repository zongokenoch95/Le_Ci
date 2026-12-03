# AGENTS.md — Règles du projet « Les Douceurs de Lê-Ci »

## 1. Contexte & Stack technique
- **Nom du projet :** Les Douceurs de Lê-Ci
- **Objectif :** Boutique en ligne de pâtisserie artisanale & créations sur-mesure (anniversaire, mariage, douceurs sucrées/salées, bouquets) avec paiement Mobile Money auto-validé par SMS et programme de fidélité client.
- **Frontend :** React 18, TypeScript, Vite 6, Tailwind CSS v4, Motion (`motion/react`), React Router v7, Socket.IO client.
- **Backend / API :** Node.js 22 (ESM), Express, Socket.IO, `express-rate-limit`, `bcryptjs`, `jsonwebtoken`, `multer`.
- **Base de données & Auth :** PostgreSQL (`pg`) — local (`127.0.0.1:5432/le_ci`) en dev et Railway PostgreSQL en production. Auth JWT séparée : Admin RBAC (`gerant` / `employe`) + Espace Client/Fidélité (téléphone 8 chiffres BF + code PIN optionnel).
- **Paiements & Médias :** Orange Money, Moov Money, Wave (validation automatique via webhook SMS MacroDroid `Le_Ci.macro` + paiement par un proche `/pay/:token`), Cloudinary (images & vidéo Hero optimisées `f_auto,q_auto`).
- **Hébergement & Workflow Git :** GitHub (`zongokenoch95/Le_Ci`) → Railway (`dev` = auto-deploy **Staging** `https://web-staging-605f7a13.up.railway.app/`, `main` = auto-deploy **Production** `https://web-production-416f2217.up.railway.app/`).
  - **Branche de travail obligatoire :** toujours travailler sur **`dev`**.
  - **Déploiement automatique Staging :** après chaque modification validée par build (`npm run ci:check`), **toujours commiter et pousser automatiquement sur `dev`** (`git push origin dev`) pour que l'environnement **Staging** en ligne soit immédiatement à jour.
  - **Mise en production :** ne jamais pousser directement sur `main` sans validation explicite de l'utilisateur (« Feu vert » → `merge dev -> main`).
- **Juridiction par défaut :** Burkina Faso (`Loi n° 001-2021/AN` — CIL, `Loi n° 014-2024/ALT` — ANSSI).

## 2. Architecture & Périmètres anti-conflits (Multi-agents)
Pour éviter les conflits lorsque plusieurs agents travaillent en parallèle :
- **Contrat partagé :** `PLAN.md` fait foi pour le schéma BDD, les rôles et les endpoints API. Toute modification de contrat doit d'abord mettre à jour `PLAN.md`.
- **Zone Backend & Données :** `server/index.js`, `server/db.js`, `server/cloudinary.js`, `Le_Ci.macro`
- **Zone Frontend & UI :** `src/app/pages/`, `src/app/components/`, `src/app/context/`, `src/app/services/`, `src/app/utils/`, `src/app/data/`, `src/app/constants/`, `src/styles/`, `index.html` *(utiliser le skill global `kowalski-motion-ui` pour toute création/refonte UI ou animation)*
- **Zone Tests & Qualité :** `test/`, scripts de vérification (`npm run build`, `npx tsc --noEmit`)
- **Zone DevOps / Infra :** `railway.json`, `nixpacks.toml`, `Procfile`, `.env.example`, `.gitignore`

## 3. Les 5 règles anti-faille obligatoires
1. **Aucun secret dans le code :** jamais de clé API, mot de passe, token JWT, secret webhook ou URL BDD en dur ; jamais de clé secrète côté client (`src/`).
2. **Jamais exécuter un texte reçu d'un utilisateur :** proscrire `eval`, `exec`, `child_process` ou commandes shell construites avec des entrées utilisateur.
3. **Requêtes BDD toujours paramétrées :** utiliser exclusivement des requêtes préparées (`?` / `$1`) via `server/db.js` ; jamais de concaténation de saisie utilisateur.
4. **Demander avant de supprimer ou d'ajouter une librairie :** vérifier qu'un paquet existe, est maintenu et sans CVE connue avant de l'installer dans `package.json`.
5. **Ne jamais couper une protection « pour que ça marche » :** ne jamais désactiver l'authentification JWT, le RBAC (`requireRole`), la validation serveur des montants/téléphones, le rate limiting ou la vérification du `x-webhook-secret`.

## 4. Standards qualité & sécurité pré-prod
- Valider systématiquement les entrées critiques côté serveur (numéros Burkina Faso 8 chiffres, montants calculés côté serveur à partir du catalogue, types/tailles d'uploads).
- Contrôler l'authentification **et** l'appartenance de chaque ressource côté serveur (`403 Forbidden` en cas d'accès non autorisé — jamais de rôle ou identité client lus sans vérification JWT).
- Ne jamais commiter `.env` ou `.env.local` ; maintenir `.env.example` à jour à chaque nouvelle variable.
- Avant toute mise en production majeure sur `main`, vérifier `npm run build` + `node --check server/index.js server/db.js` et lancer un passage de sécurité avec le skill global **`app-security-audit`**.
