import { CONFIG } from '../../../config.js';
import { t } from '../i18n/index.js';
import { getPlanning } from '../api/planning.api.js';
import { getCurrentWeekRange } from '../utils/dates.js';
import { validateDateRange } from '../utils/validators.js';
import { loadingHtml } from '../ui/loader.js';
import { setButtonLoading } from '../ui/loader.js';
import { toastError } from '../ui/toast.js';
import { ApiError } from '../api/client.js';

const week = getCurrentWeekRange();

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1 data-i18n="planning.title">${t('planning.title')}</h1>
      <p class="page-subtitle" data-i18n="planning.subtitle">${t('planning.subtitle')}</p>
    </div>
    <div class="card" style="margin-bottom:1.5rem">
      <form id="planning-form">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="filiere" data-i18n="planning.filiere">${t('planning.filiere')}</label>
            <input class="form-input" type="text" id="filiere" name="filiere" value="${CONFIG.DEFAULT_FILIERE}" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="debut" data-i18n="planning.debut">${t('planning.debut')}</label>
            <input class="form-input" type="date" id="debut" name="debut" value="${week.debut}" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="fin" data-i18n="planning.fin">${t('planning.fin')}</label>
            <input class="form-input" type="date" id="fin" name="fin" value="${week.fin}" required>
          </div>
        </div>
        <button type="submit" class="btn btn-primary" data-i18n="planning.search">${t('planning.search')}</button>
      </form>
    </div>
    <div id="planning-results">${loadingHtml()}</div>
  `;

  const form = container.querySelector('#planning-form');
  const results = container.querySelector('#planning-results');

  async function load() {
    const filiere = form.filiere.value.trim();
    const debut = form.debut.value;
    const fin = form.fin.value;

    if (!validateDateRange(debut, fin)) {
      toastError(t('planning.invalidDates'));
      return;
    }

    results.innerHTML = loadingHtml();
    const btn = form.querySelector('button[type="submit"]');
    setButtonLoading(btn, true);

    try {
      const res = await getPlanning(filiere, debut, fin);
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
  const meta = res.meta || {};

  if (!data.length) {
    el.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📅</div>
        <p data-i18n="planning.empty">${t('planning.empty')}</p>
      </div>`;
    return;
  }

  el.innerHTML = `
    <div class="meta-bar">
      <span><strong data-i18n="planning.week">${t('planning.week')}</strong>: ${meta.semaine || ''}</span>
      <span><strong data-i18n="planning.total">${t('planning.total')}</strong>: ${meta.total_cours ?? data.length}</span>
    </div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th data-i18n="planning.colSalle">${t('planning.colSalle')}</th>
            <th data-i18n="planning.colDate">${t('planning.colDate')}</th>
            <th data-i18n="planning.colJour">${t('planning.colJour')}</th>
            <th data-i18n="planning.colCours">${t('planning.colCours')}</th>
            <th data-i18n="planning.colHoraire">${t('planning.colHoraire')}</th>
            <th data-i18n="planning.colFiliere">${t('planning.colFiliere')}</th>
          </tr>
        </thead>
        <tbody>
          ${data.map((row) => `
            <tr>
              <td>${escapeHtml(row.salle)}</td>
              <td>${escapeHtml(row.date)}</td>
              <td>${escapeHtml(row.jour)}</td>
              <td>${escapeHtml(row.cours)}</td>
              <td>${escapeHtml(row.horaire)}</td>
              <td>${escapeHtml(row.filiere)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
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
