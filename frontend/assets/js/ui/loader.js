import { t } from '../i18n/index.js';

export function loadingHtml() {
  return `<div class="loading-overlay"><span class="spinner spinner-dark"></span><span>${t('common.loading')}</span></div>`;
}

export function setButtonLoading(btn, loading) {
  if (!btn) return;
  btn.disabled = loading;
  if (loading) {
    btn.dataset.originalText = btn.innerHTML;
    btn.innerHTML = `<span class="spinner"></span> ${t('common.loading')}`;
  } else if (btn.dataset.originalText) {
    btn.innerHTML = btn.dataset.originalText;
    delete btn.dataset.originalText;
  }
}
