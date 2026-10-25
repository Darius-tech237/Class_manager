import { t } from '../i18n/index.js';
import { createSalle, getSalles } from '../api/salles.api.js';
import { CAMPUS, ROOM_TYPES } from '../utils/dates.js';
import { validateRequired } from '../utils/validators.js';
import { loadingHtml, setButtonLoading } from '../ui/loader.js';
import { clearFieldErrors, clearFormError, showFormError, showFieldError } from '../ui/formHelpers.js';
import { toastSuccess, toastError } from '../ui/toast.js';
import { ApiError } from '../api/client.js';

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1 data-i18n="admin.salleTitle">${t('admin.salleTitle')}</h1>
      <p class="page-subtitle" data-i18n="admin.salleSubtitle">${t('admin.salleSubtitle')}</p>
    </div>
    <div id="admin-salles-list">${loadingHtml()}</div>
    <div class="card" style="max-width:480px">
      <form id="salle-form" novalidate>
        <div class="form-group">
          <label class="form-label" for="nom" data-i18n="admin.nom">${t('admin.nom')}</label>
          <input class="form-input" type="text" id="nom" name="nom" required placeholder="A101">
        </div>
        <div class="form-group">
          <label class="form-label" for="capacite" data-i18n="admin.capacite">${t('admin.capacite')}</label>
          <input class="form-input" type="number" id="capacite" name="capacite" required min="1">
        </div>
        <div class="form-group">
          <label class="form-label" for="campus" data-i18n="admin.campus">${t('admin.campus')}</label>
          <select class="form-select" id="campus" name="campus" required>
            ${CAMPUS.map((c) => `<option value="${c}">${c}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="type" data-i18n="admin.type">${t('admin.type')}</label>
          <select class="form-select" id="type" name="type" required>
            ${ROOM_TYPES.map((rt) => `<option value="${rt}">${rt}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">
            <input type="checkbox" id="necessiteValidation" name="necessiteValidation">
            <span data-i18n="admin.needsValidation">${t('admin.needsValidation')}</span>
          </label>
        </div>
        <button type="submit" class="btn btn-primary" data-i18n="admin.submit">${t('admin.submit')}</button>
      </form>
    </div>
  `;

  const listContainer = container.querySelector('#admin-salles-list');
  async function loadSalles() {
    listContainer.innerHTML = loadingHtml();
    try {
      const res = await getSalles();
      if (!res.data || !res.data.length) {
        listContainer.innerHTML = `<div class="alert alert-info">${t('salles.empty')}</div>`;
        return;
      }
      listContainer.innerHTML = `
        <div class="card" style="margin-bottom:1.5rem">
          <div class="card-header"><strong>${t('admin.salleListTitle')}</strong></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>${t('admin.salleId')}</th>
                  <th>${t('admin.nom')}</th>
                  <th>${t('admin.capacite')}</th>
                  <th>${t('admin.campus')}</th>
                  <th>${t('admin.type')}</th>
                  <th>${t('admin.actif')}</th>
                  <th>${t('admin.approvalRequired')}</th>
                </tr>
              </thead>
              <tbody>
                ${res.data.map((s) => `
                  <tr>
                    <td>${escapeHtml(s.id_salle)}</td>
                    <td>${escapeHtml(s.nom)}</td>
                    <td>${escapeHtml(s.capacite)}</td>
                    <td>${escapeHtml(s.campus)}</td>
                    <td>${escapeHtml(s.type)}</td>
                    <td>${Number(s.actif) === 1 ? t('admin.active') : t('admin.inactive')}</td>
                    <td>${Number(s.necessiteValidation) === 1 ? t('admin.yes') : t('admin.no')}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : t('common.error');
      listContainer.innerHTML = `<div class="alert alert-danger">${escapeHtml(msg)}</div>`;
    }
  }

  await loadSalles();

  const form = container.querySelector('#salle-form');
  const validationField = form.necessiteValidation;
  const typeField = form.type;

  function updateValidationField() {
    const isMeetingRoom = typeField.value === 'Salle reunion';
    if (isMeetingRoom) validationField.checked = true;
    validationField.disabled = isMeetingRoom;
  }

  typeField.addEventListener('change', updateValidationField);
  updateValidationField();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    clearFormError(form);

    const data = {
      nom: form.nom.value.trim(),
      capacite: form.capacite.value,
      campus: form.campus.value,
      type: form.type.value,
      necessiteValidation: validationField.checked ? '1' : '0',
    };

    let valid = true;
    ['nom', 'capacite', 'campus', 'type'].forEach((field) => {
      if (!validateRequired(data[field])) {
        showFieldError(form[field], t('common.required'));
        valid = false;
      }
    });
    if (parseInt(data.capacite, 10) < 1) {
      showFieldError(form.capacite, t('common.required'));
      valid = false;
    }
    if (!valid) return;

    const btn = form.querySelector('button[type="submit"]');
    setButtonLoading(btn, true);
    try {
      const res = await createSalle(data);
      toastSuccess(res.message || t('admin.success'));
      form.reset();
      updateValidationField();
      await loadSalles();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : t('common.error');
      showFormError(form, msg);
      toastError(msg);
    } finally {
      setButtonLoading(btn, false);
    }
  });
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
