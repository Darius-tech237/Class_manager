import { t } from '../i18n/index.js';
import {
  getOfficialPlanning,
  getOfficialPlanningOptions,
  getPlanningRooms,
  previewOfficialPlanning,
  saveOfficialPlanning,
} from '../api/planning.api.js?v=20261020-admin-print';
import { setButtonLoading } from '../ui/loader.js';
import { toastError, toastSuccess } from '../ui/toast.js';
import { ApiError } from '../api/client.js';

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const COLUMNS = [
  'id_salle', 'code_matiere', 'enseignant', 'filiere', 'jour',
  'heure_debut', 'heure_fin', 'semestre', 'annee_academique',
];
let removePrintListeners = null;

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>${t('admin.planningTitle')}</h1>
      <p class="page-subtitle">${t('admin.planningSubtitle')}</p>
    </div>
    <div class="admin-planning-grid">
      <section class="card">
        <h2 class="card-title">${t('admin.planningManualTitle')}</h2>
        <form id="official-planning-form">
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="official-room">${t('planning.room')}</label>
              <select class="form-select" id="official-room" name="id_salle" required>
                <option value="">${t('common.loading')}</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="official-course">${t('admin.courseCode')}</label>
              <input class="form-input" id="official-course" name="code_matiere" maxlength="50" required>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="official-teacher">${t('admin.teacher')}</label>
              <input class="form-input" id="official-teacher" name="enseignant" maxlength="40" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="official-program">${t('planning.filiere')}</label>
              <input class="form-input" id="official-program" name="filiere" maxlength="100" required>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="official-day">${t('admin.day')}</label>
              <select class="form-select" id="official-day" name="jour" required>
                ${DAYS.map((day) => `<option value="${day}">${day}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="official-start">${t('reservation.heureDebut')}</label>
              <input class="form-input" type="time" id="official-start" name="heure_debut" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="official-end">${t('reservation.heureFin')}</label>
              <input class="form-input" type="time" id="official-end" name="heure_fin" required>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="official-semester">${t('reservation.semestre')}</label>
              <select class="form-select" id="official-semester" name="semestre">
                <option value="1">1</option>
                <option value="2">2</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="official-year">${t('reservation.annee')}</label>
              <input class="form-input" id="official-year" name="annee_academique" pattern="\\d{4}-\\d{4}" required>
            </div>
          </div>
          <button type="submit" class="btn btn-primary">${t('admin.saveCourse')}</button>
        </form>
      </section>
      <section class="card">
        <h2 class="card-title">${t('admin.planningImportTitle')}</h2>
        <p>${t('admin.planningImportHelp')}</p>
        <p class="admin-planning-columns"><code>${COLUMNS.join(', ')}</code></p>
        <form id="official-import-form">
          <div class="form-group">
            <label class="form-label" for="official-file">${t('admin.planningFile')}</label>
            <input class="form-input" type="file" id="official-file" name="file" accept=".csv,.xlsx" required>
          </div>
          <button type="submit" class="btn btn-primary">${t('admin.previewImport')}</button>
        </form>
        <div id="official-import-preview" aria-live="polite"></div>
      </section>
    </div>
    <section class="card admin-timetable-controls">
      <h2 class="card-title">${t('admin.fullTimetableTitle')}</h2>
      <p>${t('admin.fullTimetableHelp')}</p>
      <form id="official-timetable-form">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="timetable-type">${t('admin.timetableGroupBy')}</label>
            <select class="form-select" id="timetable-type" name="type">
              <option value="filiere">${t('planning.filiere')}</option>
              <option value="salle">${t('planning.room')}</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="timetable-year">${t('reservation.annee')}</label>
            <select class="form-select" id="timetable-year" name="academicYear" required disabled>
              <option value="">${t('common.loading')}</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="timetable-filter">${t('admin.timetableSelection')}</label>
            <select class="form-select" id="timetable-filter" name="filter" required disabled>
              <option value="">${t('common.loading')}</option>
            </select>
          </div>
        </div>
        <button type="submit" class="btn btn-primary">${t('admin.showTimetable')}</button>
      </form>
    </section>
    <section id="official-timetable-print" class="admin-timetable-print" aria-live="polite">
      <div class="empty-state">${t('admin.chooseTimetablePrompt')}</div>
    </section>
  `;

  const manualForm = container.querySelector('#official-planning-form');
  const importForm = container.querySelector('#official-import-form');
  const roomSelect = manualForm.elements.id_salle;
  const preview = container.querySelector('#official-import-preview');
  const timetableForm = container.querySelector('#official-timetable-form');
  const timetableType = timetableForm.elements.type;
  const timetableYear = timetableForm.elements.academicYear;
  const timetableFilter = timetableForm.elements.filter;
  const timetableOutput = container.querySelector('#official-timetable-print');
  let timetableOptions = null;
  removePrintListeners?.();
  const prepareTimetablePrint = () => {
    if (timetableOutput.querySelector('.admin-timetable-day')) {
      document.body.classList.add('printing-official-timetable');
    }
  };
  const restoreTimetableScreen = () => document.body.classList.remove('printing-official-timetable');
  window.addEventListener('beforeprint', prepareTimetablePrint);
  window.addEventListener('afterprint', restoreTimetableScreen);
  removePrintListeners = () => {
    window.removeEventListener('beforeprint', prepareTimetablePrint);
    window.removeEventListener('afterprint', restoreTimetableScreen);
    restoreTimetableScreen();
  };

  const now = new Date();
  const academicStart = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  manualForm.elements.annee_academique.value = `${academicStart}-${academicStart + 1}`;

  try {
    const roomResponse = await getPlanningRooms();
    const rooms = roomResponse.data || [];
    roomSelect.innerHTML = `<option value="">${t('admin.selectRoom')}</option>${rooms.map((room) => `
      <option value="${escapeHtml(room.id_salle)}">${escapeHtml(room.nom)} · ${escapeHtml(room.campus)}</option>
    `).join('')}`;
    roomSelect.disabled = rooms.length === 0;
  } catch (error) {
    roomSelect.innerHTML = `<option value="">${t('planning.roomsUnavailable')}</option>`;
    roomSelect.disabled = true;
    toastError(error instanceof ApiError ? error.message : t('common.error'));
  }

  try {
    timetableOptions = await getOfficialPlanningOptions();
    applyTimetableOptions();
  } catch (error) {
    timetableYear.innerHTML = `<option value="">${t('common.error')}</option>`;
    timetableYear.disabled = true;
    timetableFilter.disabled = true;
    toastError(error instanceof ApiError ? error.message : t('common.error'));
  }

  function updateTimetableFilters() {
    if (!timetableOptions) return;
    const values = timetableType.value === 'salle'
      ? (timetableOptions.rooms || []).map((room) => ({
        value: room.id_salle,
        label: `${room.nom} · ${room.campus}`,
      }))
      : (timetableOptions.filieres?.[timetableYear.value] || []).map((filiere) => ({
        value: filiere,
        label: filiere,
      }));
    timetableFilter.innerHTML = `<option value="">${escapeHtml(t('admin.chooseTimetableSelection'))}</option>${values.map((item) => `
      <option value="${escapeHtml(item.value)}">${escapeHtml(item.label)}</option>
    `).join('')}`;
    timetableFilter.disabled = values.length === 0;
    if (!values.length) {
      timetableFilter.innerHTML = `<option value="">${escapeHtml(t('admin.noTimetableSelection'))}</option>`;
    }
  }

  function applyTimetableOptions() {
    const years = timetableOptions.years || [];
    timetableYear.innerHTML = years.map((year) => `
      <option value="${escapeHtml(year)}">${escapeHtml(year)}</option>
    `).join('');
    timetableYear.disabled = years.length === 0;
    const currentYear = `${academicStart}-${academicStart + 1}`;
    timetableYear.value = years.includes(currentYear) ? currentYear : (years[0] || '');
    updateTimetableFilters();
  }

  async function refreshTimetableOptions() {
    try {
      timetableOptions = await getOfficialPlanningOptions();
      applyTimetableOptions();
    } catch (error) {
      toastError(error instanceof ApiError ? error.message : t('common.error'));
    }
  }

  timetableType.addEventListener('change', updateTimetableFilters);
  timetableYear.addEventListener('change', () => {
    if (timetableType.value === 'filiere') updateTimetableFilters();
  });
  timetableForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!timetableFilter.value || !timetableYear.value) return;
    const button = timetableForm.querySelector('button[type="submit"]');
    setButtonLoading(button, true);
    timetableOutput.innerHTML = `<div class="loading-overlay"><span class="spinner spinner-dark"></span><span>${t('common.loading')}</span></div>`;
    try {
      const response = await getOfficialPlanning(timetableType.value, timetableFilter.value, timetableYear.value);
      renderOfficialTimetable(timetableOutput, response);
    } catch (error) {
      const message = error instanceof ApiError ? error.message : t('common.error');
      timetableOutput.innerHTML = `<div class="alert alert-danger">${escapeHtml(message)}</div>`;
      toastError(message);
    } finally {
      setButtonLoading(button, false);
    }
  });

  manualForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const row = Object.fromEntries(COLUMNS.map((field) => [field, manualForm.elements[field].value.trim()]));
    const button = manualForm.querySelector('button[type="submit"]');
    setButtonLoading(button, true);
    try {
      const response = await saveOfficialPlanning([row]);
      toastSuccess(response.message || t('admin.planningSaved'));
      await refreshTimetableOptions();
      manualForm.reset();
      manualForm.elements.annee_academique.value = `${academicStart}-${academicStart + 1}`;
    } catch (error) {
      if (error instanceof ApiError && error.status === 409 && error.payload?.conflicts?.length) {
        const conflictingCourses = error.payload.conflicts[0].cours
          .map((course) => `${course.code_matiere} (${course.heure_debut}–${course.heure_fin})`)
          .join(', ');
        const replace = window.confirm(`${t('admin.conflictFound')}: ${conflictingCourses}\n\n${t('admin.replacePrompt')}`);
        if (!replace) return;
        try {
          const response = await saveOfficialPlanning([row], { 0: 'replace' });
          toastSuccess(response.message || t('admin.planningSaved'));
          await refreshTimetableOptions();
          manualForm.reset();
          manualForm.elements.annee_academique.value = `${academicStart}-${academicStart + 1}`;
        } catch (retryError) {
          toastError(retryError instanceof ApiError ? retryError.message : t('common.error'));
        }
      } else {
        toastError(error instanceof ApiError ? error.message : t('common.error'));
      }
    } finally {
      setButtonLoading(button, false);
    }
  });

  importForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const file = importForm.elements.file.files[0];
    if (!file) return;
    const button = importForm.querySelector('button[type="submit"]');
    setButtonLoading(button, true);
    preview.innerHTML = '';
    try {
      const response = await previewOfficialPlanning(file);
      renderImportPreview(preview, response, async (resolutions) => {
        const commitButton = preview.querySelector('[data-import-commit]');
        setButtonLoading(commitButton, true);
        try {
          const result = await saveOfficialPlanning(response.rows, resolutions);
          toastSuccess(`${result.message || t('admin.planningSaved')} (${result.inserted}; ${result.skipped} ${t('admin.skipped')})`);
          await refreshTimetableOptions();
          preview.innerHTML = '';
          importForm.reset();
        } catch (error) {
          toastError(error instanceof ApiError ? error.message : t('common.error'));
        } finally {
          if (commitButton?.isConnected) setButtonLoading(commitButton, false);
        }
      });
    } catch (error) {
      const message = error instanceof ApiError ? error.message : t('common.error');
      preview.innerHTML = `<div class="alert alert-danger">${escapeHtml(message)}</div>`;
      toastError(message);
    } finally {
      setButtonLoading(button, false);
    }
  });
}

function renderImportPreview(container, response, onCommit) {
  const conflicts = new Map((response.conflicts || []).map((item) => [Number(item.index), item.cours]));
  container.innerHTML = `
    <div class="admin-import-summary">
      <strong>${response.rows.length} ${t('admin.coursesToImport')}</strong>
      ${conflicts.size ? `<span class="alert alert-warning">${conflicts.size} ${t('admin.conflictCount')}</span>` : ''}
    </div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr>
          <th>${t('admin.courseCode')}</th><th>${t('planning.filiere')}</th><th>${t('planning.room')}</th>
          <th>${t('admin.day')}</th><th>${t('reservation.heureDebut')}–${t('reservation.heureFin')}</th><th>${t('admin.conflictAction')}</th>
        </tr></thead>
        <tbody>${response.rows.map((row, index) => {
          const rowConflicts = conflicts.get(index) || [];
          return `<tr class="${rowConflicts.length ? 'admin-import-conflict' : ''}">
            <td>${escapeHtml(row.code_matiere)}</td>
            <td>${escapeHtml(row.filiere)}</td>
            <td>${escapeHtml(row.salle)}</td>
            <td>${escapeHtml(row.jour)}</td>
            <td>${escapeHtml(row.heure_debut)}–${escapeHtml(row.heure_fin)}</td>
            <td>${rowConflicts.length ? `
              <label class="visually-hidden" for="conflict-${index}">${t('admin.conflictAction')}</label>
              <select class="form-select admin-conflict-select" id="conflict-${index}" data-conflict-index="${index}" required>
                <option value="">${t('admin.chooseConflictAction')}</option>
                <option value="ignore">${t('admin.ignoreConflict')}</option>
                <option value="replace">${t('admin.replaceConflict')}</option>
              </select>
              <small>${rowConflicts.map((course) => `${escapeHtml(course.code_matiere)} · ${escapeHtml(course.heure_debut)}–${escapeHtml(course.heure_fin)}`).join('<br>')}</small>
            ` : t('admin.noConflict')}</td>
          </tr>`;
        }).join('')}</tbody>
      </table>
    </div>
    <div class="admin-import-actions">
      <button type="button" class="btn btn-secondary" data-import-cancel>${t('admin.cancelImport')}</button>
      <button type="button" class="btn btn-primary" data-import-commit>${t('admin.saveImport')}</button>
    </div>
  `;

  container.querySelector('[data-import-cancel]').addEventListener('click', () => {
    container.innerHTML = '';
  });
  container.querySelector('[data-import-commit]').addEventListener('click', () => {
    const resolutions = {};
    let valid = true;
    container.querySelectorAll('[data-conflict-index]').forEach((select) => {
      if (!select.value) {
        select.setCustomValidity(t('admin.chooseConflictAction'));
        select.reportValidity();
        valid = false;
      } else {
        select.setCustomValidity('');
        resolutions[select.dataset.conflictIndex] = select.value;
      }
    });
    if (valid) onCommit(resolutions);
  });
}

function renderOfficialTimetable(container, response) {
  const rows = response.data || [];
  const totalBySemester = rows.reduce((totals, row) => {
    totals[row.semestre] = (totals[row.semestre] || 0) + 1;
    return totals;
  }, {});
  const selectedLabel = response.type === 'salle'
    ? rows[0]?.salle || t('planning.room')
    : response.filter;
  if (!rows.length) {
    container.innerHTML = `<div class="empty-state">${t('admin.noTimetable')}</div>`;
    return;
  }

  const days = [
    ['Lundi', 'planning.monday'],
    ['Mardi', 'planning.tuesday'],
    ['Mercredi', 'planning.wednesday'],
    ['Jeudi', 'planning.thursday'],
    ['Vendredi', 'planning.friday'],
    ['Samedi', 'planning.saturday'],
  ];
  container.innerHTML = `
    <div class="admin-timetable-heading">
      <div class="admin-timetable-brand">
        <span class="admin-timetable-mark" aria-hidden="true">CR</span>
        <div>
          <p class="admin-timetable-eyebrow">${t('app.name')} <span>·</span> ${t('admin.officialTimetable')}</p>
          <h2>${escapeHtml(selectedLabel)}</h2>
          <p class="admin-timetable-subtitle">${response.type === 'salle' ? t('planning.room') : t('planning.filiere')} · ${escapeHtml(response.annee_academique)}</p>
        </div>
      </div>
      <div class="admin-timetable-actions">
        <div class="admin-timetable-count">
          <strong>${rows.length}</strong>
          <span>${t('planning.total')}</span>
        </div>
        <button type="button" class="btn btn-secondary admin-timetable-print-button" data-print-timetable>
          <span aria-hidden="true">&#128438;</span>${t('admin.printTimetable')}
        </button>
      </div>
    </div>
    <div class="admin-timetable-stats" aria-label="${t('admin.semesterSummary')}">
      <div class="admin-timetable-stat">
        <span>${t('admin.semesterOne')}</span>
        <strong>${totalBySemester['1'] || 0} <small>${t('admin.classes')}</small></strong>
      </div>
      <div class="admin-timetable-stat">
        <span>${t('admin.semesterTwo')}</span>
        <strong>${totalBySemester['2'] || 0} <small>${t('admin.classes')}</small></strong>
      </div>
      <div class="admin-timetable-stat admin-timetable-stat-accent">
        <span>${t('admin.timetableDays')}</span>
        <strong>${days.filter(([day]) => rows.some((row) => row.jour === day)).length} <small>/ 6</small></strong>
      </div>
    </div>
    <div class="admin-timetable-content">
    ${days.map(([day, labelKey]) => {
      const dayRows = rows.filter((row) => row.jour === day);
      if (!dayRows.length) return '';
      return `
        <section class="admin-timetable-day">
          <h3><span>${t(labelKey)}</span><span class="admin-timetable-day-count">${dayRows.length} ${t('admin.classes')}</span></h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr>
                <th>${t('admin.time')}</th>
                <th>${t('admin.courseCode')}</th>
                <th>${t('admin.teacher')}</th>
                <th>${t('planning.filiere')}</th>
                <th>${t('planning.room')}</th>
                <th>${t('reservation.semestre')}</th>
              </tr></thead>
              <tbody>${dayRows.map((row) => `
                <tr>
                  <td class="admin-timetable-time">${escapeHtml(row.heure_debut.slice(0, 5))}<span>–</span>${escapeHtml(row.heure_fin.slice(0, 5))}</td>
                  <td class="admin-timetable-course">${escapeHtml(row.code_matiere)}</td>
                  <td>${escapeHtml(row.enseignant)}</td>
                  <td>${escapeHtml(row.filiere)}</td>
                  <td>${escapeHtml(row.salle)}</td>
                  <td><span class="admin-timetable-semester">${escapeHtml(row.semestre === '1' ? t('admin.semesterShortOne') : t('admin.semesterShortTwo'))}</span></td>
                </tr>
              `).join('')}</tbody>
            </table>
          </div>
        </section>
      `;
    }).join('')}
    </div>
    <footer class="admin-timetable-footer">
      <span>${t('admin.officialTimetable')} · ${escapeHtml(response.annee_academique)}</span>
      <span>${rows.length} ${t('admin.classes')}</span>
    </footer>
  `;
  container.querySelector('[data-print-timetable]').addEventListener('click', () => {
    document.body.classList.add('printing-official-timetable');
    window.print();
  });
}

function escapeHtml(value) {
  if (value == null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function destroy() {
  removePrintListeners?.();
  removePrintListeners = null;
}
