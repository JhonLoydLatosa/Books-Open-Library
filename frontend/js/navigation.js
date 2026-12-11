/* App shell: hash routing, sidebar, notifications and saved preferences. */
import { api } from './api.js';
import { icon } from './icons.js';
import { state, esc, formatDate, empty, loading, showError, toast, openModal } from './ui.js';
import * as dashboard from './dashboard.js';
import * as browse from './browse-books.js';
import * as library from './my-library.js';
import * as favorites from './favorites.js';
import * as categories from './categories.js';
import * as settings from './settings.js';

const PAGES = {
  dashboard: { title: 'Dashboard', module: dashboard },
  'browse-books': { title: 'Browse Books', module: browse },
  'my-library': { title: 'My Library', module: library },
  favorites: { title: 'Favorites', module: favorites },
  categories: { title: 'Categories', module: categories },
  settings: { title: 'Settings', module: settings },
};

const $ = (id) => document.getElementById(id);
const main = $('main');
const templates = new Map();
let navigation = 0;

async function template(name) {
  if (!templates.has(name)) {
    const response = await fetch(`pages/${name}.html`);
    if (!response.ok) throw new Error('This page could not be loaded.');
    templates.set(name, await response.text());
  }
  return templates.get(name);
}

async function route() {
  const [name = 'dashboard', param] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const key = Object.hasOwn(PAGES, name) ? name : 'dashboard';
  const page = PAGES[key];
  const mine = ++navigation;

  document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close());
  document.querySelectorAll('.sidebar [data-page]').forEach((link) => {
    if (link.dataset.page === key) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  $('page-title').textContent = page.title;
  document.title = `${page.title} | cahier.`;
  setMenu(false);
  $('bell-panel').hidden = true;

  try {
    const html = await template(key);
    if (mine !== navigation) return;
    // A fresh container per visit keeps late responses off the current page.
    const view = document.createElement('div');
    view.innerHTML = html;
    main.replaceChildren(view);
    window.scrollTo(0, 0);
    await page.module.init(view, param);
  } catch (error) {
    if (mine === navigation) showError(main, error, route);
  }
}

/* ---------- Preferences and profile ---------- */

function applySettings() {
  const { theme = 'light', accent = 'blue', compact_mode: compact } = state.settings;
  const root = document.documentElement;
  const prefersDark = matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme;
  root.dataset.accent = accent;
  root.classList.toggle('compact', Boolean(compact));
}

export function renderAvatar(element, profile) {
  const initials = (profile.full_name || '?').split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase();
  element.innerHTML = profile.profile_image
    ? `<img src="${esc(profile.profile_image)}" alt="">`
    : esc(initials);
}

function applyProfile() {
  renderAvatar($('avatar'), state.profile);
  $('profile-name').textContent = state.profile.full_name || '';
}

window.addEventListener('cahier:preferences', () => {
  applySettings();
  applyProfile();
  refreshBadge();
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applySettings);

/* ---------- Notifications ---------- */

// Which activity you have already seen is a per-browser convenience only.
const seen = {
  get: () => { try { return Number(localStorage.getItem('cahier.seen')) || 0; } catch { return 0; } },
  set: (id) => { try { localStorage.setItem('cahier.seen', id); } catch { /* storage unavailable */ } },
};

async function refreshBadge() {
  const badge = $('bell-badge');
  const { notifications_enabled: enabled, notify_badge: show } = state.settings;
  if (enabled === false || show === false) { badge.hidden = true; return; }
  try {
    const items = await api.activity(10);
    const unseen = items.filter((item) => item.id > seen.get()).length;
    badge.textContent = unseen > 9 ? '9+' : unseen;
    badge.hidden = unseen === 0;
  } catch {
    badge.hidden = true;
  }
}

async function toggleNotifications() {
  const panel = $('bell-panel');
  panel.hidden = !panel.hidden;
  $('bell-button').setAttribute('aria-expanded', String(!panel.hidden));
  if (panel.hidden) return;
  if (state.settings.notifications_enabled === false) {
    panel.innerHTML = empty('Notifications are off', '', '<a href="#/settings">Change in Settings</a>');
    return;
  }
  loading(panel);
  try {
    const items = await api.activity(10);
    panel.innerHTML = items.length
      ? `<h2>Notifications</h2><ul>${items.map((item) =>
          `<li>${esc(item.description)}<time>${formatDate(item.created_at, true)}</time></li>`).join('')}</ul>`
      : empty('No notifications yet');
    if (items[0]) seen.set(items[0].id);
    $('bell-badge').hidden = true;
  } catch (error) {
    showError(panel, error);
  }
}

/* ---------- Mobile menu ---------- */

function setMenu(open) {
  document.body.classList.toggle('menu-open', open);
  $('menu-button').setAttribute('aria-expanded', String(open));
  $('scrim').hidden = !open;
}

async function start() {
  document.querySelectorAll('[data-icon]').forEach((node) => { node.innerHTML = icon(node.dataset.icon); });
  try {
    const user = await api.me();
    state.profile = user;
  } catch {
    window.location.replace('/login.html');
    return;
  }
  $('menu-button').addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  $('scrim').addEventListener('click', () => setMenu(false));
  $('sidebar').addEventListener('click', (event) => { if (event.target.closest('a')) setMenu(false); });
  $('bell-button').addEventListener('click', toggleNotifications);
  $('skip-link').addEventListener('click', (event) => { event.preventDefault(); main.focus(); });
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.notification-area')) $('bell-panel').hidden = true;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { setMenu(false); $('bell-panel').hidden = true; }
  });
  window.addEventListener('hashchange', () => { route(); refreshBadge(); });
  $('logout-button').addEventListener('click', async () => {
    const { dialog, close } = openModal('Confirm Logout', `
      <p>Are you sure you want to logout?</p>
      <div class="actions">
        <button type="button" class="button button-plain" data-cancel>Cancel</button>
        <button type="button" class="button button-danger" data-confirm>Logout</button>
      </div>`);
    dialog.querySelector('[data-cancel]').addEventListener('click', close);
    dialog.querySelector('[data-confirm]').addEventListener('click', async () => {
      close();
      try { await api.logout(); } catch {}
      for (const key of Object.keys(localStorage)) if (key.startsWith('cahier')) localStorage.removeItem(key);
      sessionStorage.clear();
      window.location.replace('/');
    });
  });

  const [prefs, profile] = await Promise.allSettled([api.settings(), api.profile()]);
  if (prefs.status === 'fulfilled') state.settings = prefs.value;
  else toast(prefs.reason.message, 'error');
  if (profile.status === 'fulfilled') state.profile = profile.value;
  applySettings();
  applyProfile();
  refreshBadge();
  route();
}

start();

