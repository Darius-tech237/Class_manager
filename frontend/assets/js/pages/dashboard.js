import { t, getLang } from '../i18n/index.js';
import { getUser, isLoggedIn } from '../state/auth.js';
import { getRoleLabel, canReserve, isAdmin } from '../utils/roles.js';

export async function render(container) {
  const user = getUser();
  const loggedIn = isLoggedIn();
  const lang = getLang();

  container.innerHTML = `
    <div class="page-header">
      <h1 data-i18n="dashboard.title">${t('dashboard.title')}</h1>
      ${loggedIn
        ? `<p class="page-subtitle">${t('dashboard.welcome')}, <strong>${user.prenom || ''} ${user.nom || ''}</strong>
           <span class="badge badge-primary" style="margin-left:0.5rem">${t('dashboard.role')}: ${getRoleLabel(user, lang)}</span></p>`
        : `<p class="page-subtitle" data-i18n="dashboard.guest">${t('dashboard.guest')}</p>`
      }
    </div>

    ${!loggedIn ? `
      <div class="alert alert-info" data-i18n="dashboard.guestCta">${t('dashboard.guestCta')}</div>
      <div class="grid-2" style="margin-bottom:2rem">
        <a href="#/login" class="quick-link-card">
          <h3 data-i18n="nav.login">${t('nav.login')}</h3>
          <p data-i18n="auth.loginSubtitle">${t('auth.loginSubtitle')}</p>
        </a>
        <a href="#/register" class="quick-link-card">
          <h3 data-i18n="nav.register">${t('nav.register')}</h3>
          <p data-i18n="auth.registerSubtitle">${t('auth.registerSubtitle')}</p>
        </a>
      </div>
    ` : ''}

    <h2 style="margin-bottom:1rem" data-i18n="dashboard.quickLinks">${t('dashboard.quickLinks')}</h2>
    <div class="quick-links">
      <a href="#/planning" class="quick-link-card">
        <h3 data-i18n="nav.planning">${t('nav.planning')}</h3>
        <p data-i18n="planning.subtitle">${t('planning.subtitle')}</p>
      </a>
      <a href="#/salles" class="quick-link-card">
        <h3 data-i18n="nav.salles">${t('nav.salles')}</h3>
        <p data-i18n="salles.subtitle">${t('salles.subtitle')}</p>
      </a>
      ${loggedIn && canReserve(user) ? `
        <a href="#/reservations/new" class="quick-link-card">
          <h3 data-i18n="nav.reservation">${t('nav.reservation')}</h3>
          <p data-i18n="reservation.subtitle">${t('reservation.subtitle')}</p>
        </a>
      ` : ''}
      ${loggedIn && isAdmin(user) ? `
        <a href="#/admin/salles/new" class="quick-link-card">
          <h3 data-i18n="nav.adminSalle">${t('nav.adminSalle')}</h3>
          <p data-i18n="admin.salleSubtitle">${t('admin.salleSubtitle')}</p>
        </a>
      ` : ''}
    </div>
  `;
}
