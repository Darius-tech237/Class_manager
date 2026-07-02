import { CONFIG } from '../../../config.js';
import en from './en.js';
import fr from './fr.js';

const LANG_KEY = 'campus_resa_lang';
const dicts = { en, fr };

let currentLang = localStorage.getItem(LANG_KEY) || CONFIG.DEFAULT_LANG || 'fr';
const listeners = new Set();

export function getLang() {
  return currentLang;
}

export function setLang(lang) {
  if (!dicts[lang]) return;
  currentLang = lang;
  localStorage.setItem(LANG_KEY, lang);
  document.documentElement.lang = lang;
  updateLangButtons();
  applyI18nToDom();
  listeners.forEach((fn) => fn(lang));
}

export function onLangChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function t(key, vars = {}) {
  const dict = dicts[currentLang] || dicts.fr;
  let str = dict[key] ?? dicts.en[key] ?? key;
  Object.entries(vars).forEach(([k, v]) => {
    str = str.replace(`{${k}}`, v);
  });
  return str;
}

function updateLangButtons() {
  document.querySelectorAll('.lang-btn').forEach((btn) => {
    const active = btn.dataset.lang === currentLang;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

export function applyI18nToDom(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });
}

export function initI18n() {
  document.documentElement.lang = currentLang;
  updateLangButtons();
  applyI18nToDom();

  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => setLang(btn.dataset.lang));
  });
}
