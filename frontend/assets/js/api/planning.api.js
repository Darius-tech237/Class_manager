import { request } from './client.js';

export async function getPlanning(filiere, debut, fin) {
  const params = new URLSearchParams({ filiere, debut, fin });
  return request(`planning.php?${params}`);
}
