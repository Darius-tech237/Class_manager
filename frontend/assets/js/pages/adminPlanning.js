import { t } from '../i18n/index.js';
import { getPlanningRooms, previewOfficialPlanning, saveOfficialPlanning } from '../api/planning.api.js';
import { setButtonLoading } from '../ui/loader.js';
import { toastError, toastSuccess } from '../ui/toast.js';
import { ApiError } from '../api/client.js';

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const COLUMNS = [
  'id_salle', 'code_matiere', 'enseignant', 'filiere', 'jour',
  'heure_debut', 'heure_fin', 'semestre', 'annee_academique',
];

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
  `;

  const manualForm = container.querySelector('#official-planning-form');
  const importForm = container.querySelector('#official-import-form');
  const roomSelect = manualForm.elements.id_salle;
  const preview = container.querySelector('#official-import-preview');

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

  manualForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const row = Object.fromEntries(COLUMNS.map((field) => [field, manualForm.elements[field].value.trim()]));
    const button = manualForm.querySelector('button[type="submit"]');
    setButtonLoading(button, true);
    try {
      const response = await saveOfficialPlanning([row]);
      toastSuccess(response.message || t('admin.planningSaved'));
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

function escapeHtml(value) {
  if (value == null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function destroy() {}
