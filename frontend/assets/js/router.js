import { t } from './i18n/index.js';
import { getUser, isLoggedIn } from './state/auth.js';
import { canReserve, isAdmin } from './utils/roles.js';
import { toastError } from './ui/toast.js';

import * as dashboard from './pages/dashboard.js';
import * as login from './pages/login.js';
import * as register from './pages/register.js';
import * as planning from './pages/planning.js?v=20261020-program-select';
import * as salles from './pages/salles.js';
import * as reservationNew from './pages/reservationNew.js';
import * as adminSalleNew from './pages/adminSalleNew.js';
import * as adminPlanning from './pages/adminPlanning.js?v=20261020-admin-print';

const routes = {
  '/dashboard': { page: dashboard, public: true },
  '/login': { page: login, guestOnly: true },
  '/register': { page: register, guestOnly: true },
  '/planning': { page: planning, public: true },
  '/salles': { page: salles, public: true },
  '/reservations/new': { page: reservationNew, auth: true, roles: [1, 2, 3] },
  '/admin/salles/new': { page: adminSalleNew, auth: true, roles: [1] },
  '/admin/planning': { page: adminPlanning, auth: true, roles: [1] },
};

let currentPage = null;
let mainEl = null;

export function navigate(path) {
  window.location.hash = `#${path}`;
}

export function getCurrentPath() {
  const hash = window.location.hash.slice(1) || '/dashboard';
  const [path] = hash.split('?');
  return path.startsWith('/') ? path : `/${path}`;
}

export function getQueryParams() {
  const hash = window.location.hash.slice(1);
  const qIdx = hash.indexOf('?');
  if (qIdx === -1) return {};
  const params = new URLSearchParams(hash.slice(qIdx + 1));
  const out = {};
  params.forEach((v, k) => { out[k] = v; });
  return out;
}

function getNavItems() {
  const user = getUser();
  const loggedIn = isLoggedIn();
  const items = [
    { path: '/dashboard', label: 'nav.dashboard' },
    { path: '/planning', label: 'nav.planning' },
    { path: '/salles', label: 'nav.salles' },
  ];
  if (loggedIn && canReserve(user)) {
    items.push({ path: '/reservations/new', label: 'nav.reservation' });
  }
  if (loggedIn && isAdmin(user)) {
    items.push({ path: '/admin/salles/new', label: 'nav.adminSalle' });
    items.push({ path: '/admin/planning', label: 'nav.adminPlanning' });
  }
  return items;
}

export function renderNav() {
  const path = getCurrentPath();
  const items = getNavItems();
  const navHtml = items.map((item) =>
    `<a href="#${item.path}" class="nav-link${path === item.path ? ' active' : ''}" data-i18n="${item.label}">${t(item.label)}</a>`
  ).join('');

  const desktop = document.getElementById('nav-desktop');
  const mobile = document.getElementById('nav-mobile');
  if (desktop) desktop.innerHTML = navHtml;
  if (mobile) mobile.innerHTML = navHtml;

  const userMenu = document.getElementById('user-menu');
  if (!userMenu) return;

  if (isLoggedIn()) {
    const user = getUser();
    const name = [user?.prenom, user?.nom].filter(Boolean).join(' ') || user?.email || '';
    userMenu.innerHTML = `
      <span class="user-name" title="${name}">${name}</span>
      <button type="button" class="btn btn-secondary btn-sm" id="logout-btn" data-i18n="nav.logout">${t('nav.logout')}</button>
    `;
    document.getElementById('logout-btn')?.addEventListener('click', async () => {
      const { logout } = await import('./state/auth.js');
      const { toastSuccess } = await import('./ui/toast.js');
      await logout();
      toastSuccess(t('auth.logoutSuccess'));
      renderNav();
      navigate('/dashboard');
    });
  } else {
    userMenu.innerHTML = `
      <a href="#/login" class="btn btn-secondary btn-sm" data-i18n="nav.login">${t('nav.login')}</a>
      <a href="#/register" class="btn btn-primary btn-sm" data-i18n="nav.register">${t('nav.register')}</a>
    `;
  }
}

async function handleRoute() {
  const path = getCurrentPath();
  const route = routes[path];

  if (!route) {
    navigate('/dashboard');
    return;
  }

  const user = getUser();
  const loggedIn = isLoggedIn();

  if (route.guestOnly && loggedIn) {
    navigate('/dashboard');
    return;
  }

  if (route.auth && !loggedIn) {
    navigate('/login');
    return;
  }

  if (route.roles && user) {
    const roleId = user.id_role ?? user.role_id;
    if (!route.roles.includes(roleId)) {
      toastError(t('common.forbidden'));
      navigate('/dashboard');
      return;
    }
  }

  if (currentPage?.destroy) currentPage.destroy();

  renderNav();
  mainEl.innerHTML = '';
  const params = getQueryParams();
  currentPage = route.page;
  await route.page.render(mainEl, params);
}

export function initRouter() {
  mainEl = document.getElementById('app-main');
  window.addEventListener('hashchange', handleRoute);

  document.getElementById('menu-toggle')?.addEventListener('click', () => {
    const nav = document.getElementById('nav-mobile');
    const btn = document.getElementById('menu-toggle');
    const open = nav.classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
  });

  if (!window.location.hash) {
    window.location.hash = '#/dashboard';
  } else {
    handleRoute();
  }
}

export function refreshRoute() {
  handleRoute();
}
