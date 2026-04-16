import axios from 'axios';

/**
 * Client HTTP partagé pour appeler FastAPI depuis Node.
 * Ajoute systématiquement le header X-Internal-Key.
 */
const aiClient = axios.create({
  baseURL: process.env.AI_SERVICES_URL || 'http://localhost:8000',
  timeout: 60_000, // LLM peut prendre du temps
});

aiClient.interceptors.request.use((config) => {
  const key = process.env.INTERNAL_API_KEY;
  if (key) {
    config.headers['X-Internal-Key'] = key;
  }
  return config;
});

export default aiClient;
