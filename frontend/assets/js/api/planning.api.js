import { request } from './client.js';

export async function getPlanning(filiere, debut, fin) {
  const params = new URLSearchParams({ debut, fin });
  if (filiere) params.set('filiere', filiere);
  return request(`planning.php?${params}`);
}

export async function getRoomPlanning(salleId, debut, fin) {
  const params = new URLSearchParams({ salle_id: salleId, debut, fin });
  return request(`planning.php?${params}`);
}

export async function getPlanningRooms() {
  return request('planning.php?action=salles');
}

export async function getPlanningFilieres() {
  return request('planning.php?action=filieres');
}
