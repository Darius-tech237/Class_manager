import { request } from './client.js';

export async function getDisponibles(jour, heure) {
  const params = new URLSearchParams();
  if (jour) params.set('jour', jour);
  if (heure) params.set('heure', heure);
  const qs = params.toString();
  return request(`salles/disponibles.php${qs ? `?${qs}` : ''}`);
}

export async function getSalles() {
  return request('salles/index.php', {
    auth: true,
  });
}

export async function createSalle(data) {
  return request('salles/create.php', {
    method: 'POST',
    form: data,
    auth: true,
  });
}
