import { initI18n, onLangChange } from './i18n/index.js';
import { initAuth, onAuthChange } from './state/auth.js';
import { initRouter, renderNav, refreshRoute } from './router.js?v=20261025-header-footer-2';

async function boot() {
  initI18n();
  await initAuth();
  initRouter();

  onLangChange(() => {
    renderNav();
    refreshRoute();
  });

  onAuthChange(() => {
    renderNav();
  });
}

boot().catch((err) => {
  console.error('App boot failed:', err);
  document.getElementById('app-main').innerHTML =
    `<div class="alert alert-danger">Failed to start application. Check console.</div>`;
});
