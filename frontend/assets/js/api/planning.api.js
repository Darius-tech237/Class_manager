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

export async function previewOfficialPlanning(file) {
  const formData = new FormData();
  formData.set('action', 'preview');
  formData.set('file', file);
  return request('planning-admin.php', { method: 'POST', formData, auth: true });
}

export async function saveOfficialPlanning(rows, resolutions = {}) {
  return request('planning-admin.php', {
    method: 'POST',
    json: { action: 'commit', rows, resolutions },
    auth: true,
  });
}

export async function getOfficialPlanningOptions() {
  return request('planning-admin.php', {
    method: 'POST',
    json: { action: 'options' },
    auth: true,
  });
}

export async function getOfficialPlanning(type, filter, academicYear) {
  return request('planning-admin.php', {
    method: 'POST',
    json: {
      action: 'list',
      type,
      filter,
      annee_academique: academicYear,
    },
    auth: true,
  });
}
