import { t } from '../i18n/index.js';
import { createSalle } from '../api/salles.api.js';
import { CAMPUS, ROOM_TYPES } from '../utils/dates.js';
import { validateRequired } from '../utils/validators.js';
import { setButtonLoading } from '../ui/loader.js';
import { clearFieldErrors, clearFormError, showFormError, showFieldError } from '../ui/formHelpers.js';
import { toastSuccess, toastError } from '../ui/toast.js';
import { ApiError } from '../api/client.js';

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1 data-i18n="admin.salleTitle">${t('admin.salleTitle')}</h1>
      <p class="page-subtitle" data-i18n="admin.salleSubtitle">${t('admin.salleSubtitle')}</p>
    </div>
    <div class="alert alert-info" data-i18n="admin.wip">${t('admin.wip')}</div>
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
        <button type="submit" class="btn btn-primary" data-i18n="admin.submit">${t('admin.submit')}</button>
      </form>
    </div>
  `;

  const form = container.querySelector('#salle-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    clearFormError(form);

    const data = {
      nom: form.nom.value.trim(),
      capacite: form.capacite.value,
      campus: form.campus.value,
      type: form.type.value,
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
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : t('common.error');
      showFormError(form, msg);
      toastError(msg);
    } finally {
      setButtonLoading(btn, false);
    }
  });
}

export function destroy() {}
