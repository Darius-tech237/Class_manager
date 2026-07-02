import { t } from '../i18n/index.js';
import { getUser } from '../state/auth.js';
import { createReservation } from '../api/reservations.api.js';
import { getSallesCache } from './salles.js';
import { JOURS, MOTIFS, SEMESTRES, getAcademicYear } from '../utils/dates.js';
import { validateTimeRange, validateRequired } from '../utils/validators.js';
import { setButtonLoading } from '../ui/loader.js';
import { clearFieldErrors, clearFormError, showFormError, showFieldError } from '../ui/formHelpers.js';
import { toastSuccess, toastError } from '../ui/toast.js';
import { ApiError } from '../api/client.js';

export async function render(container, params = {}) {
  const user = getUser();
  const salles = getSallesCache();
  const prefillSalle = params.id_salle || '';
  const prefillJour = params.jour ? decodeURIComponent(params.jour) : '';

  const roomOptions = salles.length
    ? salles.map((s) => `<option value="${s.id_salle}"${String(s.id_salle) === String(prefillSalle) ? ' selected' : ''}>${s.nom} (${s.campus}) — ${s.type}</option>`).join('')
    : '';

  container.innerHTML = `
    <div class="page-header">
      <h1 data-i18n="reservation.title">${t('reservation.title')}</h1>
      <p class="page-subtitle" data-i18n="reservation.subtitle">${t('reservation.subtitle')}</p>
    </div>
    <div class="card" style="max-width:560px">
      <form id="reservation-form" novalidate>
        <input type="hidden" name="id_user" value="${user?.id_user || ''}">

        <div class="form-group">
          <label class="form-label" for="id_salle" data-i18n="reservation.idSalle">${t('reservation.idSalle')}</label>
          ${salles.length ? `
            <select class="form-select" id="id_salle" name="id_salle" required>
              <option value="">${t('reservation.selectRoom')}</option>
              ${roomOptions}
            </select>
          ` : `
            <input class="form-input" type="number" id="id_salle" name="id_salle" value="${prefillSalle}" required min="1">
            <p class="form-hint">${t('reservation.selectRoom')} — visit ${t('nav.salles')} first for a list</p>
          `}
        </div>

        <div class="form-group">
          <label class="form-label" for="jour" data-i18n="reservation.jour">${t('reservation.jour')}</label>
          <select class="form-select" id="jour" name="jour" required>
            ${JOURS.map((j) => `<option value="${j}"${j === prefillJour ? ' selected' : ''}>${j}</option>`).join('')}
          </select>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="heure_debut" data-i18n="reservation.heureDebut">${t('reservation.heureDebut')}</label>
            <input class="form-input" type="time" id="heure_debut" name="heure_debut" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="heure_fin" data-i18n="reservation.heureFin">${t('reservation.heureFin')}</label>
            <input class="form-input" type="time" id="heure_fin" name="heure_fin" required>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="semestre" data-i18n="reservation.semestre">${t('reservation.semestre')}</label>
            <select class="form-select" id="semestre" name="semestre" required>
              ${SEMESTRES.map((s) => `<option value="${s}">${s}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="annee_academique" data-i18n="reservation.annee">${t('reservation.annee')}</label>
            <input class="form-input" type="text" id="annee_academique" name="annee_academique" value="${getAcademicYear()}" required>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="motif" data-i18n="reservation.motif">${t('reservation.motif')}</label>
          <select class="form-select" id="motif" name="motif" required>
            ${MOTIFS.map((m) => `<option value="${m}">${t(`motif.${m}`)}</option>`).join('')}
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="commentaire" data-i18n="reservation.commentaire">${t('reservation.commentaire')}</label>
          <textarea class="form-textarea" id="commentaire" name="commentaire" rows="3"></textarea>
        </div>

        <div id="conflict-alert"></div>

        <button type="submit" class="btn btn-primary" data-i18n="reservation.submit">${t('reservation.submit')}</button>
      </form>
    </div>
  `;

  const form = container.querySelector('#reservation-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    clearFormError(form);
    container.querySelector('#conflict-alert').innerHTML = '';

    const data = {
      id_user: user.id_user,
      id_salle: form.id_salle.value,
      jour: form.jour.value,
      heure_debut: form.heure_debut.value,
      heure_fin: form.heure_fin.value,
      semestre: form.semestre.value,
      annee_academique: form.annee_academique.value.trim(),
      motif: form.motif.value,
      commentaire: form.commentaire.value.trim(),
    };

    let valid = true;
    ['id_salle', 'jour', 'heure_debut', 'heure_fin', 'semestre', 'annee_academique', 'motif'].forEach((field) => {
      if (!validateRequired(data[field])) {
        showFieldError(form[field], t('common.required'));
        valid = false;
      }
    });
    if (!validateTimeRange(data.heure_debut, data.heure_fin)) {
      showFieldError(form.heure_fin, t('reservation.invalidTime'));
      valid = false;
    }
    if (!valid) return;

    const btn = form.querySelector('button[type="submit"]');
    setButtonLoading(btn, true);
    try {
      const res = await createReservation(data);
      toastSuccess(res.message || t('reservation.success'));
      form.reset();
      form.annee_academique.value = getAcademicYear();
      form.id_user.value = user.id_user;
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const conflict = err.payload?.conflit;
        container.querySelector('#conflict-alert').innerHTML = `
          <div class="alert alert-warning">
            <strong data-i18n="reservation.conflict">${t('reservation.conflict')}</strong>: ${escapeHtml(err.message)}
            ${conflict ? `<pre class="conflict-details">${escapeHtml(JSON.stringify(conflict, null, 2))}</pre>` : ''}
          </div>`;
      } else {
        const msg = err instanceof ApiError ? err.message : t('common.error');
        showFormError(form, msg);
        toastError(msg);
      }
    } finally {
      setButtonLoading(btn, false);
    }
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function destroy() {}
