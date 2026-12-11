# Guide de migration & lancement sur Ubuntu — Les Douceurs de Lê-Ci

Ce guide explique étape par étape comment récupérer le projet **Les Douceurs de Lê-Ci** sur un nouvel ordinateur **Ubuntu**, configurer l'environnement local (Node.js 22 + PostgreSQL) et relancer le développement ainsi que les déploiements sur Railway.

---

## 1. Fichiers à sauvegarder depuis l'ancien PC Windows (avant formatage)

Tout le code source est déjà sauvegardé sur GitHub (`https://github.com/zongokenoch95/Le_Ci.git`, branche `main`) et les données de production sont sur **Railway PostgreSQL**.

Les fichiers suivants sont **exclus de Git** (pour des raisons de sécurité) — copie-les sur une clé USB ou un stockage chiffré :

1. **`.env`** (`c:\Users\Dell\SAAS\Le_Ci\.env`) : variables locales (`DATABASE_URL`, `JWT_SECRET`, `WEBHOOK_SECRET`, clés `CLOUDINARY_*`).
   > *Note : en cas d'oubli, les variables de production restent consultables dans le tableau de bord Railway → onglet **Variables**.*
2. **`fidelityy.md`** (`c:\Users\Dell\SAAS\Le_Ci\fidelityy.md`) : documentation locale du programme de fidélité.
3. **Fichiers MacroDroid (`Le_Ci*.macro`)** s'ils sont stockés sur l'ancien PC.
4. *(Optionnel)* **Skills IA globaux** (`C:\Users\Dell\.agents\skills\`) à recopier dans `~/.agents/skills/` sur Ubuntu.

---

## 2. Installer les prérequis sur Ubuntu

Ouvre un terminal (`Ctrl + Alt + T`) et exécute :

```bash
# Mettre à jour les paquets et installer Git, curl et PostgreSQL
sudo apt update && sudo apt install -y git curl postgresql postgresql-contrib

# Installer nvm puis Node.js 22 LTS
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
source ~/.bashrc
nvm install 22
nvm use 22

# Vérifier les versions installées
node -v   # doit afficher v22.x.x
npm -v
git --version
```

---

## 3. Cloner le projet et installer les dépendances

```bash
# Choisir ton dossier de travail (ex: ~/projets)
mkdir -p ~/projets && cd ~/projets

# Cloner le dépôt GitHub
git clone https://github.com/zongokenoch95/Le_Ci.git
cd Le_Ci

# Installer les dépendances Node.js
npm install
```

---

## 4. Configurer `.env` et la base PostgreSQL locale

### A. Créer le fichier `.env`
Copie ton `.env` sauvegardé à la racine de `~/projets/Le_Ci/.env`, ou crée-le depuis le modèle :

```bash
cp .env.example .env
nano .env
```

Assure-toi que `DATABASE_URL` pointe vers ta base locale :
```env
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/le_ci
```

### B. Créer la base PostgreSQL locale `le_ci`

```bash
# Démarrer et activer PostgreSQL au démarrage d'Ubuntu
sudo systemctl enable --now postgresql

# Définir le mot de passe de l'utilisateur postgres (adapter si différent dans .env)
sudo -u postgres psql -c "ALTER USER postgres WITH PASSWORD 'postgres';"

# Créer la base de données locale
sudo -u postgres createdb le_ci
```

> Au premier démarrage du serveur, `server/db.js` crée **automatiquement** toutes les tables, les catégories (dont *Accessoires*) et les produits de base.

---

## 5. Lancer le projet en local

```bash
npm run dev:all
```

- **Site Boutique (Frontend Vite) :** http://localhost:5173
- **API Backend (Express + Socket.IO) :** http://localhost:3001
- **Dashboard Admin :** http://localhost:5173/admin

---

## 6. Reconnecter Git & GitHub pour déployer sur Railway

```bash
# Configurer ton identité Git
git config --global user.name "Ton Nom"
git config --global user.email "ton-email@exemple.com"

# Installer GitHub CLI et te connecter à ton compte GitHub
sudo apt install -y gh
gh auth login
```

Pour vérifier et déployer une modification en **Production** (auto-deploy Railway sur `main`) :

```bash
npm run ci:check
git add .
git commit -m "description de ta modification"
git push origin main
```

- **Site en production :** https://web-production-416f2217.up.railway.app/
