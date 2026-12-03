import axios from 'axios';
import { handleDemoRequest } from '../demo/demoService';

export const IS_FRONTEND_DEMO_ONLY = import.meta.env.VITE_USE_BACKEND !== 'true';

function resolveApiBaseUrl() {
  const raw = (import.meta.env.VITE_API_URL || '').trim();
  if (!raw) {
    return import.meta.env.PROD ? '/api' : 'http://localhost:5000/api';
  }
  const cleaned = raw.replace(/\/+$/, '');
  return cleaned.endsWith('/api') ? cleaned : `${cleaned}/api`;
}

const API_BASE_URL = resolveApiBaseUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  ...(IS_FRONTEND_DEMO_ONLY
    ? {
        adapter: async (config) => {
          const data = await handleDemoRequest(config);
          return {
            data,
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
          };
        },
      }
    : {}),
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('smartfarm_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const isAuthRoute =
        error.config?.url?.includes('/auth/login') ||
        error.config?.url?.includes('/auth/register');
      if (!isAuthRoute) {
        localStorage.removeItem('smartfarm_token');
        localStorage.removeItem('smartfarm_user');
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err, fallback = 'Something went wrong.') {
  return err?.response?.data?.message || err?.message || fallback;
}

export default api;
