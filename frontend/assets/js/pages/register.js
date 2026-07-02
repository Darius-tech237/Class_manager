import { t } from '../i18n/index.js';
import { register } from '../state/auth.js';
import { navigate } from '../router.js';
import { toastSuccess, toastError } from '../ui/toast.js';
import { setButtonLoading } from '../ui/loader.js';
import { clearFieldErrors, clearFormError, showFormError, showFieldError } from '../ui/formHelpers.js';
import { validatePhone, validatePassword, validateRequired } from '../utils/validators.js';
import { ApiError } from '../api/client.js';

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1 data-i18n="auth.registerTitle">${t('auth.registerTitle')}</h1>
      <p class="page-subtitle" data-i18n="auth.registerSubtitle">${t('auth.registerSubtitle')}</p>
    </div>
    <div class="card auth-card">
      <form id="register-form" novalidate>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="nom" data-i18n="auth.nom">${t('auth.nom')}</label>
            <input class="form-input" type="text" id="nom" name="nom" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="prenom" data-i18n="auth.prenom">${t('auth.prenom')}</label>
            <input class="form-input" type="text" id="prenom" name="prenom" required>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="matricule" data-i18n="auth.matricule">${t('auth.matricule')}</label>
          <input class="form-input" type="text" id="matricule" name="matricule" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="telephone" data-i18n="auth.telephone">${t('auth.telephone')}</label>
          <input class="form-input" type="tel" id="telephone" name="telephone" required placeholder="677123456">
          <p class="form-hint" data-i18n="errors.phone">${t('errors.phone')}</p>
        </div>
        <div class="form-group">
          <label class="form-label" for="password" data-i18n="auth.password">${t('auth.password')}</label>
          <input class="form-input" type="password" id="password" name="password" required minlength="8">
        </div>
        <button type="submit" class="btn btn-primary btn-block" data-i18n="auth.submitRegister">${t('auth.submitRegister')}</button>
      </form>
      <p class="auth-switch">
        <span data-i18n="auth.hasAccount">${t('auth.hasAccount')}</span>
        <a href="#/login" data-i18n="nav.login">${t('nav.login')}</a>
      </p>
    </div>
  `;

  const form = container.querySelector('#register-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    clearFormError(form);

    const data = {
      nom: form.nom.value.trim(),
      prenom: form.prenom.value.trim(),
      matricule: form.matricule.value.trim(),
      telephone: form.telephone.value.trim(),
      password: form.password.value,
    };

    let valid = true;
    ['nom', 'prenom', 'matricule', 'telephone', 'password'].forEach((field) => {
      if (!validateRequired(data[field])) {
        showFieldError(form[field], t('common.required'));
        valid = false;
      }
    });
    if (!validatePhone(data.telephone)) {
      showFieldError(form.telephone, t('errors.phone'));
      valid = false;
    }
    if (!validatePassword(data.password)) {
      showFieldError(form.password, t('errors.password'));
      valid = false;
    }
    if (!valid) return;

    const btn = form.querySelector('button[type="submit"]');
    setButtonLoading(btn, true);
    try {
      await register(data);
      toastSuccess(t('auth.registerSuccess'));
      const { renderNav } = await import('../router.js');
      renderNav();
      navigate('/dashboard');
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
