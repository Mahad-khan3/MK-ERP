import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '';
if (baseURL) axios.defaults.baseURL = baseURL;

axios.defaults.timeout = 30000;
axios.defaults.withCredentials = true;

const publicAuthPaths = [
  '/api/auth/login',
  '/api/auth/refresh',
  '/api/auth/setup-status',
  '/api/auth/forgot-password',
  '/api/auth/verify-otp',
  '/api/auth/reset-password-otp',
  '/api/auth/google',
  '/api/auth/google/status',
  '/api/auth/email-status',
];

let refreshPromise = null;

export const refreshSession = () => {
  if (!refreshPromise) {
    refreshPromise = axios.post('/api/auth/refresh', {}, { skipAuthRefresh: true })
      .then((res) => {
        const session = res.data;
        if (!session?.token) throw new Error('Refresh response missing token');
        localStorage.setItem('token', session.token);
        localStorage.setItem('role', session.role || localStorage.getItem('role') || 'school_admin');
        localStorage.setItem('accountType', session.accountType || localStorage.getItem('accountType') || 'school');
        if (session.school) localStorage.setItem('school', JSON.stringify(session.school));
        if (session.account) localStorage.setItem('account', JSON.stringify(session.account));
        window.dispatchEvent(new CustomEvent('auth-refreshed', { detail: session }));
        return session.token;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

axios.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config || {};
    const url = config.url || '';
    const isPublicAuth = publicAuthPaths.some((path) => url.includes(path));
    const canRefresh = error.response?.status === 401
      && !isPublicAuth
      && !config.skipAuthRefresh
      && !config._retried
      && Boolean(localStorage.getItem('token'));

    if (canRefresh) {
      config._retried = true;
      try {
        const token = await refreshSession();
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
        return axios(config);
      } catch (refreshError) {
        return Promise.reject(error);
      }
    }
    return Promise.reject(error);
  }
);

export const downloadBlob = (data, filename) => {
  const url = window.URL.createObjectURL(new Blob([data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
};

export async function fetchAllPages(url, config = {}) {
  const pageSize = 100;
  const rows = [];
  let page = 1;
  while (page <= 100) {
    const response = await axios.get(url, {
      ...config,
      params: { ...config.params, page, limit: pageSize },
    });
    const batch = Array.isArray(response.data) ? response.data : [];
    rows.push(...batch);
    const totalPages = Number(response.headers['x-total-pages']) || page;
    if (page >= totalPages || batch.length < pageSize) break;
    page += 1;
  }
  return rows;
}

export const apiClient = axios;
export default axios;
