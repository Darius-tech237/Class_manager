import { t } from '../i18n/index.js';
import { getDisponibles } from '../api/salles.api.js';
import { JOURS, getCurrentFrenchDay, getCurrentTimeHHMM } from '../utils/dates.js';
import { canReserve } from '../utils/roles.js';
import { getUser, isLoggedIn } from '../state/auth.js';
import { loadingHtml, setButtonLoading } from '../ui/loader.js';
import { toastError } from '../ui/toast.js';
import { ApiError } from '../api/client.js';

const SALLES_CACHE_KEY = 'campus_resa_salles_cache';

export async function render(container) {
  const currentDay = getCurrentFrenchDay();
  const currentTime = getCurrentTimeHHMM();
  const jourDefault = JOURS.includes(currentDay) ? currentDay : 'Lundi';

  container.innerHTML = `
    <div class="page-header">
      <h1 data-i18n="salles.title">${t('salles.title')}</h1>
      <p class="page-subtitle" data-i18n="salles.subtitle">${t('salles.subtitle')}</p>
    </div>
    <div class="card" style="margin-bottom:1.5rem">
      <form id="salles-form">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="jour" data-i18n="salles.jour">${t('salles.jour')}</label>
            <select class="form-select" id="jour" name="jour">
              <option value="">— ${t('salles.now')} —</option>
              ${JOURS.map((j) => `<option value="${j}"${j === jourDefault ? ' selected' : ''}>${j}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="heure" data-i18n="salles.heure">${t('salles.heure')}</label>
            <input class="form-input" type="time" id="heure" name="heure" value="${currentTime}">
          </div>
        </div>
        <button type="submit" class="btn btn-primary" data-i18n="salles.search">${t('salles.search')}</button>
      </form>
    </div>
    <div id="salles-results">${loadingHtml()}</div>
  `;

  const form = container.querySelector('#salles-form');
  const results = container.querySelector('#salles-results');

  async function load() {
    const jour = form.jour.value || undefined;
    const heure = form.heure.value || undefined;

    results.innerHTML = loadingHtml();
    const btn = form.querySelector('button[type="submit"]');
    setButtonLoading(btn, true);

    try {
      const res = await getDisponibles(jour, heure);
      if (res.data) sessionStorage.setItem(SALLES_CACHE_KEY, JSON.stringify(res.data));
      renderResults(results, res);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : t('common.error');
      results.innerHTML = `<div class="alert alert-danger">${msg}</div>`;
      toastError(msg);
    } finally {
      setButtonLoading(btn, false);
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    load();
  });

  await load();
}

function renderResults(el, res) {
  const data = res.data || [];
  const user = getUser();
  const showReserve = isLoggedIn() && canReserve(user);

  if (!data.length) {
    el.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🏫</div>
        <p data-i18n="salles.empty">${t('salles.empty')}</p>
      </div>`;
    return;
  }

  el.innerHTML = `
    <div class="meta-bar">
      <span><strong data-i18n="salles.jour">${t('salles.jour')}</strong>: ${res.jour}</span>
      <span><strong data-i18n="salles.heure">${t('salles.heure')}</strong>: ${res.heure}</span>
    </div>
    <div class="grid-auto">
      ${data.map((s) => `
        <div class="card salle-card">
          <div class="salle-card-header">
            <span class="salle-card-name">${escapeHtml(s.nom)}</span>
            <span class="badge badge-primary">${escapeHtml(s.campus)}</span>
          </div>
          <div class="salle-meta">
            <span class="badge badge-muted">${escapeHtml(s.type)}</span>
            <span class="badge badge-accent">${t('salles.capacite')}: ${s.capacite}</span>
          </div>
          <p class="salle-info">
            <strong data-i18n="salles.nextEvent">${t('salles.nextEvent')}</strong>:
            ${s.prochain_cours_a
              ? `${escapeHtml(s.type_occupation || '')} ${t('salles.at')} ${escapeHtml(s.prochain_cours_a)}`
              : `<em data-i18n="salles.none">${t('salles.none')}</em>`
            }
          </p>
          ${showReserve ? `
            <a href="#/reservations/new?id_salle=${s.id_salle}&jour=${encodeURIComponent(res.jour)}" class="btn btn-primary btn-sm">
              ${t('salles.reserve')}
            </a>
          ` : ''}
        </div>
      `).join('')}
    </div>
  `;
}

function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function destroy() {}

export function getSallesCache() {
  try {
    return JSON.parse(sessionStorage.getItem(SALLES_CACHE_KEY) || '[]');
  } catch {
    return [];
  }
}
