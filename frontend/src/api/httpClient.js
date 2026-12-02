// src/api/httpClient.js
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

const ROTAS_PUBLICAS_AUTH = [
  '/auth/login',
  '/auth/signup',
  '/auth/forgot-password',
  '/auth/reset-password',
];

export async function httpClient(endpoint, options = {}) {
  const token = localStorage.getItem('auth_token');
  const isRotaPublica = ROTAS_PUBLICAS_AUTH.some((r) => endpoint.startsWith(r));

  // Sempre checa o token antes de chamadas protegidas
  if (!token && !isRotaPublica) {
    localStorage.removeItem('auth_user');
    if (window.location.pathname !== '/login') {
      window.location.replace('/login');
    }
    throw new Error('Sessão expirada. Faça login novamente.');
  }

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${BASE_URL}${endpoint}`, {
  ...options,
  cache: 'no-store',
  headers,
});

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && !isRotaPublica) {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_user');
      if (window.location.pathname !== '/login') {
        window.location.replace('/login');
      }
    }
    throw new Error(data.erro || data.message || `Erro ${response.status}`);
  }

  return data;
}