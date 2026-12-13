import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/api`
  : '/api';

const TOKEN_KEY = 'resolvehub_token';
const USER_KEY = 'resolvehub_user';

export const authStorage = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  getUser: () => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  setSession: (token, user) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clearSession: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
};

export const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = authStorage.getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const reqUrl = error?.config?.url || '';
    if (error?.response?.status === 401 && !reqUrl.includes('/auth/login')) {
      authStorage.clearSession();
      if (window.location.pathname !== '/signin') {
        window.location.href = '/signin';
      }
    }
    return Promise.reject(error);
  }
);

export function extractErrorMessage(err) {
  if (err?.response?.data?.details?.length) {
    return err.response.data.details.map((d) => `${d.field}: ${d.message}`).join('; ');
  }
  return (
    err?.response?.data?.error ||
    err?.message ||
    'An unexpected error occurred'
  );
}

export const authApi = {
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
};

export const complaintsApi = {
  list: (params = {}) => api.get('/complaints', { params }).then((r) => r.data),
  getById: (id) => api.get(`/complaints/${encodeURIComponent(id)}`).then((r) => r.data),
  create: (payload) => api.post('/complaints', payload).then((r) => r.data),
  update: (id, payload) =>
    api.patch(`/complaints/${encodeURIComponent(id)}`, payload).then((r) => r.data),
  assign: (id, payload) =>
    api.patch(`/complaints/${encodeURIComponent(id)}/assign`, payload).then((r) => r.data),
  updateStatus: (id, payload) =>
    api.patch(`/complaints/${encodeURIComponent(id)}/status`, payload).then((r) => r.data),
  remove: (id, confirm = true) =>
    api
      .delete(`/complaints/${encodeURIComponent(id)}`, { params: { confirm } })
      .then((r) => r.data),
};

export const agentsApi = {
  list: (params = {}) => api.get('/agents', { params }).then((r) => r.data),
  getById: (id) => api.get(`/agents/${encodeURIComponent(id)}`).then((r) => r.data),
  create: (payload) => api.post('/agents', payload).then((r) => r.data),
  update: (id, payload) =>
    api.patch(`/agents/${encodeURIComponent(id)}`, payload).then((r) => r.data),
  remove: (id, confirm = true) =>
    api
      .delete(`/agents/${encodeURIComponent(id)}`, { params: { confirm } })
      .then((r) => r.data),
};

export const analyticsApi = {
  get: (days = 14) => api.get('/analytics', { params: { days } }).then((r) => r.data),
};

export const metaApi = {
  get: () => api.get('/meta').then((r) => r.data),
};
