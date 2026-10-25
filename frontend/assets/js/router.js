import { getLang, t } from './i18n/index.js';
import { getUser, isLoggedIn } from './state/auth.js';
import { canReserve, getRoleLabel, isAdmin } from './utils/roles.js';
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
    `<a href="#${item.path}" class="nav-link${path === item.path ? ' active' : ''}"${path === item.path ? ' aria-current="page"' : ''} data-i18n="${item.label}">${t(item.label)}</a>`
  ).join('');

  const desktop = document.getElementById('nav-desktop');
  const mobile = document.getElementById('nav-mobile');
  if (desktop) desktop.innerHTML = navHtml;
  if (mobile) {
    const mobileAuthLinks = isLoggedIn() ? '' : `
      <div class="mobile-auth-links">
        <a href="#/login" class="nav-link${path === '/login' ? ' active' : ''}"${path === '/login' ? ' aria-current="page"' : ''} data-i18n="nav.login">${t('nav.login')}</a>
        <a href="#/register" class="nav-link${path === '/register' ? ' active' : ''}"${path === '/register' ? ' aria-current="page"' : ''} data-i18n="nav.register">${t('nav.register')}</a>
      </div>
    `;
    mobile.innerHTML = navHtml + mobileAuthLinks;
    mobile.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeMobileNavigation);
    });
  }

  const footerNav = document.getElementById('footer-nav');
  if (footerNav) footerNav.innerHTML = navHtml;
  const year = document.getElementById('copyright-year');
  if (year) year.textContent = String(new Date().getFullYear());

  const userMenu = document.getElementById('user-menu');
  if (!userMenu) return;

  if (isLoggedIn()) {
    const user = getUser();
    const name = [user?.prenom, user?.nom].filter(Boolean).join(' ') || user?.email || '';
    const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toLocaleUpperCase() || '?';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'profile-trigger';
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', 'profile-menu');
    trigger.setAttribute('aria-label', t('nav.profile', { name }));
    trigger.title = name;

    const avatar = document.createElement('span');
    avatar.className = 'profile-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = initials;
    const profileName = document.createElement('span');
    profileName.className = 'profile-name';
    profileName.textContent = name;
    const chevron = document.createElement('span');
    chevron.className = 'profile-chevron';
    chevron.setAttribute('aria-hidden', 'true');
    chevron.textContent = '▾';
    trigger.append(avatar, profileName, chevron);

    const menu = document.createElement('div');
    menu.className = 'profile-menu';
    menu.id = 'profile-menu';
    menu.hidden = true;
    menu.setAttribute('role', 'group');
    menu.setAttribute('aria-label', t('nav.profile', { name }));

    const identity = document.createElement('div');
    identity.className = 'profile-menu-identity';
    const identityName = document.createElement('strong');
    identityName.textContent = name;
    identity.append(identityName);
    const role = getRoleLabel(user, getLang());
    if (role) {
      const identityRole = document.createElement('span');
      identityRole.textContent = role;
      identity.append(identityRole);
    }

    const logoutButton = document.createElement('button');
    logoutButton.type = 'button';
    logoutButton.className = 'profile-logout';
    logoutButton.textContent = t('nav.logout');
    menu.append(identity, logoutButton);
    userMenu.replaceChildren(trigger, menu);
    trigger.id = 'profile-trigger';

    trigger.addEventListener('click', () => {
      const open = trigger.getAttribute('aria-expanded') === 'true';
      trigger.setAttribute('aria-expanded', String(!open));
      menu.hidden = open;
      if (!open) {
        closeMobileNavigation();
        logoutButton.focus();
      }
    });

    logoutButton.addEventListener('click', async () => {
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
  closeMobileNavigation();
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
    if (open) nav.querySelector('a')?.focus();
  });

  document.addEventListener('click', (event) => {
    const userMenu = document.getElementById('user-menu');
    if (userMenu && !userMenu.contains(event.target)) closeProfileMenu();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const profileTrigger = document.getElementById('profile-trigger');
    const profileMenu = document.getElementById('profile-menu');
    if (profileTrigger?.getAttribute('aria-expanded') === 'true') {
      closeProfileMenu();
      profileTrigger.focus();
      return;
    }
    const menuToggle = document.getElementById('menu-toggle');
    const mobileNav = document.getElementById('nav-mobile');
    if (mobileNav?.classList.contains('open')) {
      closeMobileNavigation();
      menuToggle?.focus();
    }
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

function closeMobileNavigation() {
  const nav = document.getElementById('nav-mobile');
  const button = document.getElementById('menu-toggle');
  nav?.classList.remove('open');
  button?.setAttribute('aria-expanded', 'false');
}

function closeProfileMenu() {
  const trigger = document.getElementById('profile-trigger');
  const menu = document.getElementById('profile-menu');
  if (!trigger || !menu) return;
  trigger.setAttribute('aria-expanded', 'false');
  menu.hidden = true;
}
