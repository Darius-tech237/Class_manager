import { request } from './client.js';

export async function login(login, password) {
  return request('auth/login.php', {
    method: 'POST',
    json: { login, password },
  });
}

export async function register(data) {
  return request('auth/register.php', {
    method: 'POST',
    form: data,
  });
}

export async function me() {
  return request('auth/me.php', { auth: true, skipAuthRedirect: true });
}

export async function logout() {
  return request('auth/logout.php', { method: 'POST', auth: true, skipAuthRedirect: true });
}
