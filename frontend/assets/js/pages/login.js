import { t } from '../i18n/index.js';
import { login } from '../state/auth.js';
import { navigate } from '../router.js';
import { toastSuccess, toastError } from '../ui/toast.js';
import { setButtonLoading } from '../ui/loader.js';
import { clearFieldErrors, clearFormError, showFormError } from '../ui/formHelpers.js';
import { ApiError } from '../api/client.js';

let formHandler = null;

export async function render(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1 data-i18n="auth.loginTitle">${t('auth.loginTitle')}</h1>
      <p class="page-subtitle" data-i18n="auth.loginSubtitle">${t('auth.loginSubtitle')}</p>
    </div>
    <div class="card auth-card">
      <form id="login-form" novalidate>
        <div class="form-group">
          <label class="form-label" for="login" data-i18n="auth.login">${t('auth.login')}</label>
          <input class="form-input" type="text" id="login" name="login" required autocomplete="username">
        </div>
        <div class="form-group">
          <label class="form-label" for="password" data-i18n="auth.password">${t('auth.password')}</label>
          <input class="form-input" type="password" id="password" name="password" required autocomplete="current-password">
        </div>
        <button type="submit" class="btn btn-primary btn-block" data-i18n="auth.submitLogin">${t('auth.submitLogin')}</button>
      </form>
      <p class="auth-switch">
        <span data-i18n="auth.noAccount">${t('auth.noAccount')}</span>
        <a href="#/register" data-i18n="nav.register">${t('nav.register')}</a>
      </p>
    </div>
  `;

  const form = container.querySelector('#login-form');
  formHandler = async (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    clearFormError(form);

    const loginVal = form.login.value.trim();
    const password = form.password.value;
    if (!loginVal || !password) {
      showFormError(form, t('common.required'));
      return;
    }

    const btn = form.querySelector('button[type="submit"]');
    setButtonLoading(btn, true);
    try {
      await login(loginVal, password);
      toastSuccess(t('auth.loginSuccess'));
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
  };
  form.addEventListener('submit', formHandler);
}

export function destroy() {
  // listeners cleaned with container innerHTML clear
}
