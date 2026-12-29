const defaultApi = import.meta.env.DEV ? 'http://localhost:5000' : 'https://ai-report-generator-backend.onrender.com';
const baseUrl = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace(/\/$/, '') : defaultApi;
export const API_URL = `${baseUrl}/api`;

const TOKEN_KEY = 'medra_token_v1';
export const LOGOUT_EVENT = 'medra:logout';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
};

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Calls the backend as the logged-in user. `center` says which center's data to use. */
async function request(path, { method = 'GET', body, center } = {}) {
  const isForm = body instanceof FormData;
  const token = getToken();
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(center && { 'X-Center-Id': center }),
        ...(body && !isForm && { 'Content-Type': 'application/json' }),
      },
      body: isForm ? body : body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Could not reach the server. Please check that the backend is running.');
  }
  if (!res.ok) {
    if (res.status === 401 && token) window.dispatchEvent(new Event(LOGOUT_EVENT));
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data.detail || `Request failed (HTTP ${res.status})`);
  }
  return res;
}

export const api = async (path, options) => (await request(path, options)).json();
export const apiBlob = async (path, options) => (await request(path, options)).blob();

export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
