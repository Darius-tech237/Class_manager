import { CONFIG } from '../../../config.js';

const TOKEN_KEY = 'campus_resa_token';

export function getStoredToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

export function clearSession() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem('campus_resa_user');
}

export class ApiError extends Error {
  constructor(status, message, payload = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

function extractMessage(data, status) {
  if (!data || typeof data !== 'object') return `HTTP ${status}`;
  return data.message || data.error || `HTTP ${status}`;
}

export async function request(path, options = {}) {
  const { method = 'GET', json, form, formData, auth = false, skipAuthRedirect = false } = options;

  const headers = {};
  let body;

  if (json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  } else if (form !== undefined) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    body = new URLSearchParams(form).toString();
  } else if (formData !== undefined) {
    body = formData;
  }

  const token = getStoredToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = `${CONFIG.API_BASE_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;

  let response;
  try {
    response = await fetch(url, { method, headers, body });
  } catch {
    throw new ApiError(0, 'Network error — check API URL and server');
  }

  let data = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!response.ok) {
    if (response.status === 401 && auth && !skipAuthRedirect) {
      clearSession();
      window.location.hash = '#/login';
    }
    throw new ApiError(response.status, extractMessage(data, response.status), data);
  }

  return data;
}
