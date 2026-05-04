# Plateforme de Formation Interne — Maintenance Industrielle

Projet de fin d'études (PFE) — application web de formation continue pour techniciens de maintenance.

**Architecture** : MERN + Python FastAPI + APIs IA gratuites (OpenRouter, Groq).

## Stack technique

| Couche | Technologies | Hébergement prod |
|---|---|---|
| Frontend | React 18 · Vite · Tailwind · Redux Toolkit · React Router v6 | Vercel |
| Backend API | Node.js · Express · Mongoose · JWT · Socket.io · Bull | Railway |
| Services IA | Python · FastAPI · PyMuPDF · LangChain · pyirt · Pandas | Railway |
| LLM | OpenRouter (Llama 3.3, Gemini, DeepSeek — free tier) | Pay-per-token (≈ 0 €) |
| Transcription | Groq Whisper Large v3 Turbo | Gratuit |
| Embeddings | sentence-transformers (local) | Gratuit |
| Base de données | MongoDB Atlas (M0 free) | Cloud |
| Cache + Queue | Upstash Redis (free tier) | Cloud |
| Fichiers | Cloudinary (25 GB free) | CDN |

## Structure monorepo

```
.
├── client/         # React app (Vite + Tailwind + Redux)
├── server/         # Node.js Express API
├── ai_services/    # Python FastAPI (LLM, content processing, assessment)
├── .env.example    # Template des variables d'env
└── SETUP.md        # Guide de création des comptes et démarrage
```

## Démarrage rapide

1. **Créer les comptes + récupérer les clés API** → voir [`SETUP.md`](./SETUP.md)
2. **Copier `.env.example` en `.env`** et remplir toutes les variables
3. **Lancer les 3 services** (3 terminaux) :

   ```bash
   # Terminal 1 — Client
   cd client && npm install && npm run dev

   # Terminal 2 — Serveur Node
   cd server && npm install && npm run dev

   # Terminal 3 — Services Python
   cd ai_services
   python -m venv .venv
   .venv\Scripts\activate        # Windows
   pip install -r requirements.txt
   uvicorn main:app --reload --port 8000
   ```

4. **Ouvrir** http://localhost:5173

## Milestones

- [x] **M1** — Squelette monorepo (client + server + ai_services qui démarrent)
- [x] **M2** — Connexion MongoDB + modèles de base + seed
- [x] **M3** — Auth complète (register/login/JWT + rôles + ProtectedRoute)
- [x] **M4** — Upload Cloudinary (drag & drop admin + progress bar + CRUD)
- [x] **M5** — Wrapper LLM OpenRouter/Groq + cache Upstash + page test admin
- [x] **M6** — Pipeline PDF : PyMuPDF → LangChain chunks → auto-tagging LLM → embeddings sentence-transformers → MongoDB (RAG-ready)
- [x] **M7** — Bibliothèque cours (grille + filtres) + CourseDetail + admin CRUD + Video.js + react-pdf
- [x] **M8** — Transcription Groq Whisper async + génération WebVTT + sous-titres Video.js

**Sprint 1 terminé** — auth, contenu, bibliothèque, upload, pipeline PDF, transcription vidéo.

- [x] **M9** — Quiz models + LLM quiz generation (MCQ + vrai/faux)
- [x] **M10** — Quiz player (feedback + score + résultats)
- [x] **M11** — IRT Rasch adaptatif (theta estimation + optimal selection)
- [x] **M12** — SM-2 révision espacée + "Révisions du jour"
- [x] **M13** — Progress tracking + prérequis + verrouillage visuel

**Sprint 2 terminé** — quiz adaptatifs IRT, révision espacée SM-2, génération LLM, parcours avec prérequis.

- [x] **M14** Recommender LLM : top-3 cours pour l'apprenant via profil + historique + cours candidats (cache Redis 6h)
- [x] **M15** Gap analysis : agrégation des Answer → topics faibles + sévérité + modules à rejouer (cache Redis 24h)
- [x] **M16** Readiness predictor : score 0-100 par cours (déterministe + narratif LLM) + statut + actions (cache 12h)
- [x] **M17** Insights dashboard apprenant : page `/insights` consolidée (recommandations + lacunes + actions)

**Sprint 3 terminé** — personnalisation IA : recommandations, gap analysis, readiness, dashboard insights.

- [x] **M18** Notifications in-app : modèle Notification + REST + polling 30s + cloche header (course_new, quiz_done, review_due)
- [x] **M19** Analytics admin : `/admin/analytics` (utilisateurs, complétion par cours, modules difficiles, top apprenants, activité 30 j)
- [x] **M20** Polish UX : composants réutilisables (LoadingSkeleton, EmptyState, ErrorBanner, Breadcrumbs) + titres page + a11y

**Sprint 4 terminé** — notifications, analytics admin, polish UX.

- [x] **M21** Tests : pytest (SM-2 + IRT + readiness, 31 tests) + node --test (tokens JWT + scoring quiz, 16 tests) + Vitest (composants UI, 8 tests) = 55 tests verts
- [x] **M22** Sécurité : Helmet CSP strict, rate limiting (global 300/15m, IA 30/5m, auth 20/15m, polling 60/m), validation Zod sur recos/notifs, INTERNAL_API_KEY obligatoire en prod, audit deps clean

Voir [`SETUP.md`](./SETUP.md) pour le détail de chaque étape.

## Licence

Projet académique — usage privé.
