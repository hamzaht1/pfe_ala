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

## 3. MongoDB Atlas — base de données cloud

> Plan gratuit M0 : 512 MB, largement suffisant pour dev + démo

### Étape 1 — Créer un compte
1. Aller sur https://www.mongodb.com/cloud/atlas/register
2. S'inscrire (Google ou email)

### Étape 2 — Créer un cluster
1. Choisir **Deploy a database** → **M0 FREE**
2. Provider : **AWS**
3. Région : **Paris (eu-west-3)** ou **Frankfurt (eu-central-1)**
4. Cluster name : `pfe-formation`
5. **Create**

### Étape 3 — Créer un utilisateur DB
1. **Security Quickstart** s'affiche automatiquement
2. Username : `pfe_admin`
3. Password : générer un mot de passe fort → **le copier quelque part, tu ne le reverras plus**
4. **Create User**

### Étape 4 — Autoriser les IPs
1. Dans la même page : **Add IP Address**
2. Cliquer sur **Allow Access from Anywhere** (0.0.0.0/0)
   > ⚠️ Pour un PFE c'est ok. En vraie prod, on restreindrait à l'IP Railway
3. **Finish and Close**

### Étape 5 — Récupérer la connection string
1. Cluster → **Connect** → **Drivers**
2. Driver : **Node.js**, version : **5.5 or later**
3. Copier la string qui ressemble à :
   ```
   mongodb+srv://pfe_admin:<password>@pfe-formation.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
4. **Remplacer `<password>`** par ton vrai mot de passe (URL-encoder si caractères spéciaux)
5. **Ajouter `/pfe_formation_db`** avant le `?` pour spécifier la DB :
   ```
   mongodb+srv://pfe_admin:MON_PWD@pfe-formation.xxxxx.mongodb.net/pfe_formation_db?retryWrites=true&w=majority
   ```

➡️ **À garder** : cette string complète ira dans `MONGODB_URI`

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
- [ ] MongoDB Atlas : `MONGODB_URI` complète (avec password URL-encoded si besoin)
- [ ] Upstash : `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`
- [ ] Cloudinary : `CLOUD_NAME` + `API_KEY` + `API_SECRET`
- [ ] OpenRouter : `sk-or-v1-...` testée (curl OK)
- [ ] Groq : `gsk_...`
- [ ] Google AI : optionnel, peut rester vide
- [ ] `.env` créé à la racine, rempli et **jamais committé** (il est dans `.gitignore`)
- [ ] Deux secrets JWT aléatoires générés

---

## Dépannage courant

### MongoDB : "IP not whitelisted"
→ Retour dans Atlas → Network Access → **Add IP Address** → **Allow Access from Anywhere**

### MongoDB : "Authentication failed"
→ Le mot de passe contient des caractères spéciaux (`@`, `#`, `/`, `?`) non URL-encodés.
→ Aller sur https://www.urlencoder.org/ et encoder ton password avant de l'insérer dans l'URI.

### OpenRouter : "402 Payment Required" sur un modèle `:free`
→ Le tier gratuit a des quotas journaliers. Attendre ou switcher de modèle.

### Groq : clé API ne fonctionne pas
→ Vérifier qu'elle commence bien par `gsk_` (pas `sk-`, c'est OpenAI)

### Python : "python n'est pas reconnu"
→ Réinstaller Python en cochant **Add to PATH**, redémarrer le terminal
→ Sur Windows, essayer `py` au lieu de `python`

---

**Prochaine étape** : une fois les comptes créés et le `.env` rempli, me le dire pour que je génère le code de M1 (structure complète du monorepo).
