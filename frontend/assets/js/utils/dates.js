export const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

export const CAMPUS = ['A', 'B', 'C'];

export const ROOM_TYPES = ['Amphi', 'Labo', 'Salle etude', 'Salle reunion'];

export const MOTIFS = [
  'cours_hors_prog',
  'TD_hors_prog',
  'etude_groupe',
  'CC',
  'autre',
];

export const SEMESTRES = ['1', '2'];

export function getAcademicYear() {
  const y = new Date().getFullYear();
  return `${y}-${y + 1}`;
}

export function getCurrentWeekRange() {
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  return {
    debut: formatDateISO(monday),
    fin: formatDateISO(friday),
  };
}

export function formatDateISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentFrenchDay() {
  const days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  return days[new Date().getDay()];
}

export function getCurrentTimeHHMM() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
