# ai_services — FastAPI

Backend Python dédié aux tâches IA.

## Démarrage local

```bash
cd ai_services

# Créer et activer l'environnement virtuel
python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS / Linux
source .venv/bin/activate

# Installer les dépendances
pip install -r requirements.txt

# Lancer
uvicorn main:app --reload --port 8000
```

## Endpoints

- `GET /` — métadonnées
- `GET /health` — statut + providers configurés
- `GET /docs` — Swagger UI auto-généré (FastAPI)

## Structure

```
ai_services/
├── main.py                  # entrée FastAPI
├── requirements.txt
└── app/
    ├── config.py            # pydantic-settings (lit .env racine)
    └── routers/
        └── health.py        # /health
```

À venir :
- `app/llm/` : client unifié OpenRouter + Groq + cache Redis (M5)
- `app/content/` : PyMuPDF + LangChain + auto-tagging (M6)
- `app/transcription/` : Groq Whisper worker (M8)
- `app/assessment/` : IRT + SM-2 (Sprint 2)
