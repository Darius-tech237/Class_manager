export function validatePhone(phone) {
  return /^[6-9]\d{8}$/.test(phone);
}

export function validatePassword(password) {
  return password && password.length >= 8;
}

export function validateDateRange(debut, fin) {
  if (!debut || !fin) return false;
  return debut <= fin;
}

export function validateTimeRange(debut, fin) {
  if (!debut || !fin) return false;
  const normalize = (t) => (t.length === 5 ? `${t}:00` : t);
  return normalize(debut) < normalize(fin);
}

export function validateRequired(value) {
  return value !== undefined && value !== null && String(value).trim() !== '';
}
