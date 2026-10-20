import { CONFIG } from '../../../config.js';
import { t } from '../i18n/index.js';
import { getPlanning, getPlanningFilieres, getPlanningRooms, getRoomPlanning } from '../api/planning.api.js?v=20261020-program-select';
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
    <section class="planning-view-picker" aria-labelledby="planning-view-title">
      <h2 id="planning-view-title">${t('planning.selectView')}</h2>
      <div class="planning-mode-switch" role="group" aria-label="${t('planning.viewLabel')}">
        <button type="button" class="planning-mode active" aria-pressed="true" data-mode="program">
          <span class="planning-mode-icon" aria-hidden="true">F</span>
          <span class="planning-mode-copy">
            <strong>${t('planning.byProgram')}</strong>
            <small>${t('planning.modeProgramDetail')}</small>
          </span>
          <span class="planning-mode-check" aria-hidden="true">&#10003;</span>
        </button>
        <button type="button" class="planning-mode" aria-pressed="false" data-mode="room">
          <span class="planning-mode-icon" aria-hidden="true">&#9638;</span>
          <span class="planning-mode-copy">
            <strong>${t('planning.byRoom')}</strong>
            <small>${t('planning.modeRoomDetail')}</small>
          </span>
          <span class="planning-mode-check" aria-hidden="true">&#10003;</span>
        </button>
      </div>
    </section>
    <div class="card planning-filter-card">
      <form id="planning-form">
        <div class="form-row planning-filter-row">
          <div class="form-group" id="planning-program-field">
            <label class="form-label" for="filiere" data-i18n="planning.filiere">${t('planning.filiere')}</label>
            <select class="form-select" id="filiere" name="filiere" required disabled>
              <option value="">${t('planning.loadingPrograms')}</option>
            </select>
          </div>
          <div class="form-group" id="planning-room-field" hidden>
            <label class="form-label" for="salle" data-i18n="planning.room">${t('planning.room')}</label>
            <select class="form-select" id="salle" name="salle" disabled required>
              <option value="">${t('planning.loadingRooms')}</option>
            </select>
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
        <button type="submit" class="btn btn-primary planning-submit" data-i18n="planning.search">
          <span aria-hidden="true">&#8594;</span>${t('planning.search')}
        </button>
      </form>
    </div>
    <div id="planning-results">${loadingHtml()}</div>
  `;

  const form = container.querySelector('#planning-form');
  const results = container.querySelector('#planning-results');
  const programField = container.querySelector('#planning-program-field');
  const roomField = container.querySelector('#planning-room-field');
  const roomSelect = form.salle;
  const modeButtons = [...container.querySelectorAll('.planning-mode')];
  let mode = 'program';

  function setMode(nextMode) {
    mode = nextMode;
    const isRoomMode = mode === 'room';
    programField.hidden = isRoomMode;
    roomField.hidden = !isRoomMode;
    form.filiere.required = !isRoomMode;
    roomSelect.required = isRoomMode;
    modeButtons.forEach((button) => {
      const active = button.dataset.mode === mode;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    results.innerHTML = `<div class="planning-prompt">${isRoomMode ? t('planning.chooseRoomPrompt') : t('planning.chooseProgramPrompt')}</div>`;
  }

  modeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      if (button.dataset.mode !== mode) setMode(button.dataset.mode);
    });
  });

  async function load() {
    const filiere = mode === 'program' ? form.filiere.value.trim() : null;
    const salleId = mode === 'room' ? roomSelect.value : null;
    const debut = form.debut.value;
    const fin = form.fin.value;

    if (!validateDateRange(debut, fin)) {
      toastError(t('planning.invalidDates'));
      return;
    }
    if (mode === 'room' && !salleId) {
      toastError(t('planning.chooseRoom'));
      return;
    }

    results.innerHTML = loadingHtml();
    const btn = form.querySelector('button[type="submit"]');
    setButtonLoading(btn, true);

    try {
      const res = mode === 'room'
        ? await getRoomPlanning(salleId, debut, fin)
        : await getPlanning(filiere, debut, fin);
      renderResults(results, res, mode);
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

  roomSelect.addEventListener('change', () => {
    if (mode === 'room' && roomSelect.value) load();
  });

  const programSelect = form.filiere;
  programSelect.addEventListener('change', () => {
    if (mode === 'program' && programSelect.value) load();
  });

  getPlanningFilieres()
    .then((response) => {
      const filieres = response.data || [];
      programSelect.innerHTML = `<option value="">${t('planning.chooseProgram')}</option>${filieres.map((filiere) => `
        <option value="${escapeHtml(filiere)}">${escapeHtml(filiere)}</option>
      `).join('')}`;
      programSelect.disabled = filieres.length === 0;
      if (!filieres.length) {
        programSelect.innerHTML = `<option value="">${t('planning.noPrograms')}</option>`;
        return;
      }
      programSelect.value = filieres.includes(CONFIG.DEFAULT_FILIERE) ? CONFIG.DEFAULT_FILIERE : filieres[0];
      if (mode === 'program') load();
    })
    .catch((err) => {
      programSelect.innerHTML = `<option value="">${t('planning.programsUnavailable')}</option>`;
      toastError(err instanceof ApiError ? err.message : t('common.error'));
    });

  getPlanningRooms()
    .then((roomResponse) => {
      const rooms = roomResponse.data || [];
      roomSelect.innerHTML = `<option value="">${t('planning.chooseRoom')}</option>${rooms.map((room) => `
        <option value="${escapeHtml(room.id_salle)}">${escapeHtml(room.nom)} · ${escapeHtml(room.campus)} · ${escapeHtml(room.capacite)} ${t('planning.seats')}</option>
      `).join('')}`;
      roomSelect.disabled = rooms.length === 0;
      if (!rooms.length) roomSelect.innerHTML = `<option value="">${t('planning.noRooms')}</option>`;
    })
    .catch((err) => {
      roomSelect.innerHTML = `<option value="">${t('planning.roomsUnavailable')}</option>`;
      toastError(err instanceof ApiError ? err.message : t('common.error'));
    });

}

function renderResults(el, res, mode) {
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

  if (mode === 'room') {
    renderRoomSchedule(el, data, meta);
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

function renderRoomSchedule(el, data, meta) {
  const days = [
    ['Lundi', t('planning.monday')],
    ['Mardi', t('planning.tuesday')],
    ['Mercredi', t('planning.wednesday')],
    ['Jeudi', t('planning.thursday')],
    ['Vendredi', t('planning.friday')],
    ['Samedi', t('planning.saturday')],
  ];
  const lessonsByDay = new Map(days.map(([day]) => [day, []]));
  data.forEach((lesson) => {
    if (lessonsByDay.has(lesson.jour)) lessonsByDay.get(lesson.jour).push(lesson);
  });
  lessonsByDay.forEach((lessons) => lessons.sort((a, b) => a.horaire.localeCompare(b.horaire)));

  el.innerHTML = `
    <div class="planning-summary">
      <div><span class="planning-summary-label">${t('planning.period')}</span><strong>${escapeHtml(meta.semaine || '')}</strong></div>
      <div><span class="planning-summary-label">${t('planning.total')}</span><strong>${meta.total_cours ?? data.length}</strong></div>
      <div><span class="planning-summary-label">${t('planning.roomSchedule')}</span><strong>${escapeHtml(data[0].salle)}</strong></div>
    </div>
    <div class="room-schedule">
      ${days.map(([day, label]) => {
        const lessons = lessonsByDay.get(day);
        return `
          <section class="room-day">
            <h2 class="room-day-heading">${label}<span>${lessons.length}</span></h2>
            <div class="room-day-content">
              ${lessons.length ? lessons.map((lesson) => `
                <article class="room-lesson">
                  <span class="room-lesson-time">${escapeHtml(lesson.horaire)}</span>
                  <strong class="room-lesson-course">${escapeHtml(lesson.matiere || lesson.cours)}</strong>
                  <span class="room-lesson-teacher">${escapeHtml(lesson.enseignant || '')}</span>
                  <span class="room-lesson-program">${escapeHtml(lesson.filiere)}</span>
                </article>
              `).join('') : `<div class="room-day-free">${t('planning.freeDay')}</div>`}
            </div>
          </section>
        `;
      }).join('')}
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
