"""Configuration centralisée via pydantic-settings.

Le .env est lu depuis la racine du monorepo (un seul .env partagé par les 3 services).
"""
from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_ENV = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ROOT_ENV),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # Runtime
    node_env: str = "development"
    ai_services_port: int = 8000
    client_url: str = "http://localhost:5173"
    server_url: str = "http://localhost:5000"
    ai_services_url: str = "http://localhost:8000"

    # Internal API key (Node <-> Python)
    internal_api_key: str = ""

    # OpenRouter
    openrouter_api_key: str = ""
    openrouter_model: str = "meta-llama/llama-3.3-70b-instruct:free"
    openrouter_base_url: str = "https://openrouter.ai/api/v1"

    # Groq
    groq_api_key: str = ""
    groq_whisper_model: str = "whisper-large-v3-turbo"
    groq_llm_model: str = "llama-3.3-70b-versatile"
    groq_base_url: str = "https://api.groq.com/openai/v1"

    # Upstash Redis (REST API)
    upstash_redis_rest_url: str = ""
    upstash_redis_rest_token: str = ""

    # MongoDB (Python accède aussi à Mongo pour embeddings / chunks)
    mongodb_uri: str = ""

    # Cloudinary — Python utilise uniquement le cloud_name pour construire
    # les URLs d'audio extraction (transformation f_mp3). Pas besoin du secret.
    cloudinary_cloud_name: str = ""


settings = Settings()
