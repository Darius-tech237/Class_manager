export const ROLES = {
  1: { en: 'Admin', fr: 'Administrateur' },
  2: { en: 'Professor', fr: 'Professeur' },
  3: { en: 'Delegate', fr: 'Délégué' },
  4: { en: 'Student', fr: 'Étudiant' },
};

export function getRoleId(user) {
  if (!user) return null;
  return user.id_role ?? user.role_id ?? null;
}

export function isAuthenticated(user) {
  return !!user;
}

export function isAdmin(user) {
  return getRoleId(user) === 1;
}

export function canReserve(user) {
  const id = getRoleId(user);
  return id === 1 || id === 2 || id === 3;
}

export function getRoleLabel(user, lang = 'fr') {
  const id = getRoleId(user);
  if (!id || !ROLES[id]) return '';
  return ROLES[id][lang] || ROLES[id].fr;
}
