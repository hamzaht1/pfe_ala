# Guide de démarrage — Plateforme Formation Maintenance

> Suivre ce guide **dans l'ordre**. Chaque section prend 2 à 5 minutes. À la fin, tu auras toutes les clés nécessaires pour lancer le projet en local.

---

## Sommaire

1. [Outils à installer en local](#1-outils-à-installer-en-local)
2. [GitHub — créer le repo](#2-github--créer-le-repo)
3. [MongoDB Atlas — base de données cloud](#3-mongodb-atlas--base-de-données-cloud)
4. [Upstash — Redis serverless](#4-upstash--redis-serverless)
5. [Cloudinary — stockage fichiers](#5-cloudinary--stockage-fichiers)
6. [OpenRouter — LLM unifié (remplace Claude)](#6-openrouter--llm-unifié)
7. [Groq — Whisper + inference rapide](#7-groq--whisper--inference-rapide)
8. [Google AI Studio — Gemini (optionnel)](#8-google-ai-studio--gemini-optionnel)
9. [Configurer le fichier .env](#9-configurer-le-fichier-env)
10. [Lancer le projet en local](#10-lancer-le-projet-en-local)
11. [Checklist finale](#11-checklist-finale)

---

## 1. Outils à installer en local

Vérifier avec ces commandes dans un terminal :

```bash
node --version     # doit afficher v20.x ou supérieur
npm --version      # doit afficher 10.x ou supérieur
python --version   # doit afficher 3.11 ou supérieur
git --version      # n'importe quelle version récente
```

### Si manquant :

- **Node.js 20 LTS** : https://nodejs.org/ (installer "LTS")
- **Python 3.11+** : https://www.python.org/downloads/ (cocher "Add to PATH" pendant l'install)
- **Git** : https://git-scm.com/download/win

### Optionnel mais recommandé :

- **VS Code** : https://code.visualstudio.com/
- **MongoDB Compass** : https://www.mongodb.com/try/download/compass (visualiser les données)

---

## 2. GitHub — créer le repo

1. Aller sur https://github.com/new
2. Nom du repo : `pfe-formation-platform` (ou ce que tu veux)
3. **Privé** (c'est un PFE, pas besoin de le publier)
4. **Ne pas** cocher "Initialize with README" (on le crée nous-mêmes)
5. Créer
6. **Copier l'URL SSH ou HTTPS** du repo → tu en auras besoin au premier push

---

## 3. MongoDB — base de données

> 🔧 Pour le développement : **MongoDB local** (plus simple, pas de limite, pas de latence réseau).
> Tu pourras passer sur Atlas plus tard pour la démo de soutenance si tu veux.

### Option A (recommandée dev) — MongoDB Community local sur Windows

1. Télécharger l'installeur MSI : https://www.mongodb.com/try/download/community
   - Version : la plus récente stable (7.x ou 8.x)
   - Platform : Windows x64
   - Package : **MSI**
2. Lancer l'installeur :
   - Choisir **Complete** (pas Custom)
   - Cocher **Install MongoDB as a Service** (démarre auto au boot de Windows)
   - Cocher **Install MongoDB Compass** (GUI pour visualiser les données) — optionnel
3. Une fois installé, MongoDB tourne en service Windows sur `localhost:27017`

### Vérifier que MongoDB tourne

Ouvrir un **nouveau** terminal PowerShell :
```powershell
# Vérifier le service
Get-Service MongoDB

# Doit afficher Status = Running
```

Ou tester la connexion avec `mongosh` (CLI officiel, inclus dans l'installeur) :
```bash
mongosh
# Tu dois voir un prompt "test>" → taper exit pour sortir
```

### Connection string à utiliser

```
MONGODB_URI=mongodb://localhost:27017/pfe_formation_db
```

C'est déjà la valeur par défaut dans `.env.example` — aucune action nécessaire.

### Option B (optionnelle) — Docker

Si tu préfères Docker (pas d'install système) :
```bash
docker run -d -p 27017:27017 --name pfe-mongo mongo:7
```

Même connection string : `mongodb://localhost:27017/pfe_formation_db`.

### Option C (cloud, plus tard pour la soutenance) — MongoDB Atlas

<details>
<summary>Étapes Atlas (à déplier plus tard quand tu voudras déployer)</summary>

1. https://www.mongodb.com/cloud/atlas/register → s'inscrire
2. **Deploy a database** → **M0 FREE** → AWS → région Europe → `pfe-formation`
3. Créer user DB `pfe_admin` + password fort (le garder)
4. Network Access → **Allow Access from Anywhere** (0.0.0.0/0)
5. **Connect** → **Drivers** → Node.js → copier la string
6. Remplacer `<password>` et insérer `/pfe_formation_db` avant le `?`
7. Remplacer la ligne `MONGODB_URI=` dans `.env` par la nouvelle string Atlas

</details>

➡️ **À garder** : pour l'instant, garde `MONGODB_URI=mongodb://localhost:27017/pfe_formation_db`

---

## 4. Upstash — Redis serverless

> Plus simple que Redis Cloud pour démarrer. 10 000 requêtes/jour gratuit, accès HTTP (pas de driver Redis compliqué)

### Étape 1 — Créer un compte
1. https://upstash.com/ → **Sign Up** (GitHub ou Google)

### Étape 2 — Créer une base Redis
1. **Create Database**
2. Name : `pfe-cache`
3. Primary Region : **eu-west-1 (Ireland)** ou la plus proche de toi
4. Type : **Regional** (pas Global, suffit pour dev)
5. **Create**

### Étape 3 — Récupérer les credentials
1. Onglet **REST API** (par défaut)
2. Copier :
   - `UPSTASH_REDIS_REST_URL` (ex: `https://eu1-xxx-12345.upstash.io`)
   - `UPSTASH_REDIS_REST_TOKEN` (long string)

➡️ **À garder** : ces 2 valeurs iront dans `.env`

---

## 5. Cloudinary — stockage fichiers

> 25 GB gratuit — largement suffisant pour un PFE

### Étape 1 — Créer un compte
1. https://cloudinary.com/users/register_free
2. Choisir **Programmable Media** si demandé
3. Cloud name : laisser par défaut ou mettre `pfe-formation`

### Étape 2 — Récupérer les credentials
1. Dashboard d'accueil → section **Product Environment Credentials**
2. Copier :
   - `Cloud Name` (ex: `dxxxxxxxx`)
   - `API Key` (15 chiffres)
   - `API Secret` (cliquer sur l'œil pour révéler)

➡️ **À garder** : ces 3 valeurs iront dans `.env`

---

## 6. OpenRouter — LLM unifié

> Remplace Claude API. 1 clé = accès à Llama, Gemini, DeepSeek, Qwen, Mistral en tiers gratuit.

### Étape 1 — Créer un compte
1. https://openrouter.ai/ → **Sign In** (Google ou GitHub, c'est immédiat)

### Étape 2 — Créer une clé API
1. Cliquer sur son avatar → **Keys**
2. **Create Key**
3. Name : `pfe-formation-dev`
4. Credit limit : laisser vide (on utilise les modèles `:free`)
5. **Create** → copier la clé (commence par `sk-or-v1-...`)

### Étape 3 — Tester la clé (optionnel mais recommandé)
Dans un terminal :
```bash
curl https://openrouter.ai/api/v1/chat/completions \
  -H "Authorization: Bearer sk-or-v1-TA_CLE" \
  -H "Content-Type: application/json" \
  -d "{\"model\":\"meta-llama/llama-3.3-70b-instruct:free\",\"messages\":[{\"role\":\"user\",\"content\":\"Dis bonjour en français.\"}]}"
```
Si tu vois une réponse JSON avec "Bonjour", c'est bon.

### Modèles gratuits à connaître
| Modèle | Usage recommandé |
|---|---|
| `meta-llama/llama-3.3-70b-instruct:free` | Usage général, JSON structuré |
| `deepseek/deepseek-chat-v3-0324:free` | Analyse / reasoning (gap analysis) |
| `google/gemini-2.0-flash-exp:free` | Français de qualité, recommandations |
| `qwen/qwen-2.5-72b-instruct:free` | Alternative solide |

➡️ **À garder** : la clé `sk-or-v1-...` ira dans `OPENROUTER_API_KEY`

---

## 7. Groq — Whisper + inference rapide

> Alternative à OpenAI Whisper (gratuit, 10× plus rapide) + Llama 3.3 ultra-rapide pour quiz live

### Étape 1 — Créer un compte
1. https://console.groq.com/ → **Sign In** (Google ou GitHub)

### Étape 2 — Créer une clé API
1. Menu gauche → **API Keys**
2. **Create API Key**
3. Name : `pfe-formation`
4. **Submit** → copier la clé (commence par `gsk_...`)

### Modèles utiles
| Modèle | Usage |
|---|---|
| `whisper-large-v3-turbo` | Transcription audio/vidéo |
| `llama-3.3-70b-versatile` | Chat rapide (200+ tokens/s) |

➡️ **À garder** : la clé `gsk_...` ira dans `GROQ_API_KEY`

---

## 8. Google AI Studio — Gemini (optionnel)

> Optionnel — à faire plus tard si on veut comparer Gemini vs Llama sur certaines features

1. https://aistudio.google.com/ → se connecter avec Google
2. **Get API key** → **Create API key** → choisir un projet ou en créer un
3. Copier la clé

➡️ **À garder** : la clé ira dans `GOOGLE_AI_API_KEY` (peut rester vide pour l'instant)

---

## 9. Configurer le fichier .env

Une fois tous les comptes créés, dupliquer `.env.example` (à la racine du projet) en `.env` et remplir :

```bash
# === MongoDB Atlas ===
MONGODB_URI=mongodb+srv://pfe_admin:TON_PWD@pfe-formation.xxxxx.mongodb.net/pfe_formation_db?retryWrites=true&w=majority

# === Upstash Redis ===
UPSTASH_REDIS_REST_URL=https://eu1-xxx-12345.upstash.io
UPSTASH_REDIS_REST_TOKEN=AX...long_token

# === Cloudinary ===
CLOUDINARY_CLOUD_NAME=dxxxxxxxx
CLOUDINARY_API_KEY=123456789012345
CLOUDINARY_API_SECRET=xxxxxxxxxxxxxxxxxxxxxxx

# === OpenRouter (LLM principal) ===
OPENROUTER_API_KEY=sk-or-v1-xxxxxxxxxxxxxxxxxxxx
OPENROUTER_MODEL=meta-llama/llama-3.3-70b-instruct:free

# === Groq (Whisper + LLM rapide) ===
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxx
GROQ_WHISPER_MODEL=whisper-large-v3-turbo
GROQ_LLM_MODEL=llama-3.3-70b-versatile

# === Google AI (optionnel) ===
GOOGLE_AI_API_KEY=

# === JWT Secrets (générer deux strings aléatoires de 64+ chars) ===
JWT_ACCESS_SECRET=change_me_to_a_random_string_64_chars_minimum
JWT_REFRESH_SECRET=change_me_to_another_random_string_64_chars_minimum
JWT_ACCESS_EXPIRES=15m
JWT_REFRESH_EXPIRES=7d

# === Ports locaux ===
CLIENT_PORT=5173
SERVER_PORT=5000
AI_SERVICES_PORT=8000

# === URLs inter-services (local dev) ===
CLIENT_URL=http://localhost:5173
SERVER_URL=http://localhost:5000
AI_SERVICES_URL=http://localhost:8000

# === Secret partagé Node ↔ Python ===
INTERNAL_API_KEY=change_me_to_a_random_string
```

### Générer des secrets JWT aléatoires
Dans un terminal Node :
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```
Lancer deux fois pour obtenir 2 secrets différents (access + refresh).

---

## 10. Lancer le projet en local

Après que je génère le code de M1 :

### Terminal 1 — Client React
```bash
cd client
npm install
npm run dev
# → http://localhost:5173
```

### Terminal 2 — Serveur Node
```bash
cd server
npm install
npm run dev
# → http://localhost:5000
```

### Terminal 3 — Services Python
```bash
cd ai_services
python -m venv .venv
# Windows :
.venv\Scripts\activate
# Ensuite :
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
# → http://localhost:8000
```

---

## 11. Checklist finale

Avant de dire "prêt à coder", vérifier :

- [ ] Node 20+, Python 3.11+, Git installés
- [ ] Repo GitHub créé (URL copiée)
- [ ] MongoDB local installé et service en cours d'exécution (`Get-Service MongoDB` → Running)
- [ ] Upstash : `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`
- [ ] Cloudinary : `CLOUD_NAME` + `API_KEY` + `API_SECRET`
- [ ] OpenRouter : `sk-or-v1-...` testée (curl OK)
- [ ] Groq : `gsk_...`
- [ ] Google AI : optionnel, peut rester vide
- [ ] `.env` créé à la racine, rempli et **jamais committé** (il est dans `.gitignore`)
- [ ] Deux secrets JWT aléatoires générés

---

## Dépannage courant

### MongoDB local : `ECONNREFUSED 127.0.0.1:27017`
→ Le service n'est pas démarré. Dans PowerShell **admin** :
```powershell
Start-Service MongoDB
```
→ Si le service n'existe pas, réinstaller MongoDB en cochant "Install as Service".

### MongoDB local : port 27017 déjà utilisé
→ Une autre instance tourne. `Get-Process mongod` pour identifier, ou changer le port dans `mongod.cfg` (par défaut `C:\Program Files\MongoDB\Server\X.X\bin\mongod.cfg`).

### MongoDB Atlas (plus tard) : "IP not whitelisted"
→ Atlas → Network Access → **Add IP Address** → **Allow Access from Anywhere**

### MongoDB Atlas : "Authentication failed"
→ Password contient des caractères spéciaux (`@`, `#`, `/`, `?`) non URL-encodés.
→ https://www.urlencoder.org/ pour encoder avant de l'insérer dans l'URI.

### OpenRouter : "402 Payment Required" sur un modèle `:free`
→ Le tier gratuit a des quotas journaliers. Attendre ou switcher de modèle.

### Groq : clé API ne fonctionne pas
→ Vérifier qu'elle commence bien par `gsk_` (pas `sk-`, c'est OpenAI)

### Python : "python n'est pas reconnu"
→ Réinstaller Python en cochant **Add to PATH**, redémarrer le terminal
→ Sur Windows, essayer `py` au lieu de `python`

---

**Prochaine étape** : une fois les comptes créés et le `.env` rempli, me le dire pour que je génère le code de M1 (structure complète du monorepo).
