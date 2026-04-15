import axios from 'axios';

/**
 * Client HTTP partagé pour tous les appels backend.
 * Base URL = /api (proxyfié par Vite vers le serveur Node en dev).
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: false,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Intercepteur : injecter le token JWT depuis localStorage (M3)
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
