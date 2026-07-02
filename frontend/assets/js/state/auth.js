import * as authApi from '../api/auth.api.js';
import { setStoredToken, clearSession, getStoredToken, ApiError } from '../api/client.js';

const USER_KEY = 'campus_resa_user';

let user = null;
const listeners = new Set();

function loadCachedUser() {
  try {
    const raw = sessionStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveUser(u) {
  user = u;
  if (u) sessionStorage.setItem(USER_KEY, JSON.stringify(u));
  else sessionStorage.removeItem(USER_KEY);
  listeners.forEach((fn) => fn(user));
}

export function getUser() {
  return user;
}

export function isLoggedIn() {
  return !!getStoredToken() && !!user;
}

export function onAuthChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function initAuth() {
  const token = getStoredToken();
  if (!token) {
    saveUser(null);
    return null;
  }
  user = loadCachedUser();
  try {
    const res = await authApi.me();
    saveUser(res.data || res);
    return user;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      clearSession();
      saveUser(null);
    }
    return null;
  }
}

export async function login(loginVal, password) {
  const res = await authApi.login(loginVal, password);
  const token = res.data?.access_token;
  if (!token) throw new Error('No token in response');
  setStoredToken(token);
  const meRes = await authApi.me();
  saveUser(meRes.data || meRes);
  return user;
}

export async function register(data) {
  const res = await authApi.register(data);
  const token = res.token;
  if (!token) throw new Error('No token in response');
  setStoredToken(token);
  const meRes = await authApi.me();
  saveUser(meRes.data || meRes);
  return user;
}

export async function logout() {
  try {
    if (getStoredToken()) await authApi.logout();
  } catch {
    // ignore logout API errors
  }
  clearSession();
  saveUser(null);
}
