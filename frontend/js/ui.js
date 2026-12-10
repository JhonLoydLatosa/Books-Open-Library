/* Reusable building blocks shared by every page. */
import { api } from './api.js';
import { icon } from './icons.js';

export const STATUSES = ['Want to Read', 'Currently Reading', 'Completed'];

/** Preferences loaded from the database by navigation.js. */
export const state = { settings: {}, profile: {} };

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Escape every value that is placed into an HTML string. */
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ENTITIES[char]);

export const formatDate = (value, withTime = false) =>
  new Date(value).toLocaleString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric',
    ...(withTime && { hour: 'numeric', minute: '2-digit' }),
  });

export function toast(message, type = 'success') {
  const { notifications_enabled: enabled, notify_success: success } = state.settings;
  if (type === 'success' && (enabled === false || success === false)) return;
  const node = document.createElement('div');
  node.className = `toast toast-${type}`;
  node.textContent = message;
  document.getElementById('toasts').append(node);
  setTimeout(() => node.remove(), type === 'error' ? 6000 : 3500);
}

export const loading = (element) => {
  element.innerHTML = '<div class="loading"><span class="spinner"></span> Loading…</div>';
};

export const empty = (title, hint = '', action = '') =>
  `<div class="empty"><h3>${esc(title)}</h3><p>${esc(hint)}</p>${action}</div>`;

export function showError(element, error, retry) {
  element.innerHTML = `<div class="empty error"><h3>Something went wrong</h3><p>${esc(error.message)}</p>
    ${retry ? '<button type="button" class="button">Try again</button>' : ''}</div>`;
  if (retry) element.querySelector('button').addEventListener('click', retry);
}

export function cover(book, size = '') {
  // The placeholder sits underneath, so it shows if an image is missing or fails to load.
  const image = book.cover_url
    ? `<img src="${esc(book.cover_url)}" alt="Cover of ${esc(book.title)}" loading="lazy">`
    : '';
  return `<span class="cover ${size}"><span class="cover-text">${esc(book.title)}</span>${image}</span>`;
}
// Hide broken images (inline onerror handlers are blocked by the security policy).
document.addEventListener('error', (event) => {
  if (event.target.matches?.('.cover img')) event.target.remove();
}, true);

/** Open a modal dialog. Returns the <dialog> element and a close function. */
export function openModal(title, html, { wide = false } = {}) {
  const opener = document.activeElement;
  const dialog = document.createElement('dialog');
  dialog.className = wide ? 'modal modal-wide' : 'modal';
  dialog.setAttribute('aria-label', title);
  dialog.innerHTML = `
    <div class="modal-head">
      <h2>${esc(title)}</h2>
      <button type="button" class="icon-button" data-close aria-label="Close">${icon('close')}</button>
    </div>
    <div class="modal-body">${html}</div>`;
  document.body.append(dialog);
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (opener?.isConnected) opener.focus();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target.closest('[data-close]')) dialog.close();
  });
  dialog.showModal();
  return { dialog, close: () => dialog.close() };
}

export function confirmDialog(title, message, confirmLabel = 'Delete') {
  return new Promise((resolve) => {
    const { dialog } = openModal(title, `
      <p>${esc(message)}</p>
      <div class="actions">
        <button type="button" class="button button-plain" data-close>Cancel</button>
        <button type="button" class="button button-danger" data-confirm>${esc(confirmLabel)}</button>
      </div>`);
    let answer = false;
    dialog.querySelector('[data-confirm]').addEventListener('click', () => {
      answer = true;
      dialog.close();
    });
    dialog.addEventListener('close', () => resolve(answer));
  });
}

export function fieldErrors(form, details = {}) {
  form.querySelectorAll('.field-error').forEach((node) => node.remove());
  form.querySelectorAll('[aria-invalid]').forEach((node) => node.removeAttribute('aria-invalid'));
  for (const [name, message] of Object.entries(details)) {
    const input = form.elements[name];
    if (!input) continue;
    input.setAttribute('aria-invalid', 'true');
    input.insertAdjacentHTML('afterend', `<span class="field-error">${esc(message)}</span>`);
  }
  form.querySelector('[aria-invalid]')?.focus();
}

/** Disable a button while an action runs, and report any failure. */
export async function busy(button, work) {
  button.disabled = true;
  try {
    await work();
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    button.disabled = false;
  }
}

export function debounce(work, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => work(...args), delay);
  };
}

/** Run a loader, ignoring responses that arrive after a newer request. */
export function latest(element, load, render) {
  let sequence = 0;
  const run = async ({ quiet = false } = {}) => {
    const mine = ++sequence;
    if (!quiet) loading(element);
    try {
      const data = await load();
      if (mine === sequence) render(data);
    } catch (error) {
      if (mine === sequence) showError(element, error, run);
    }
  };
  return run;
}

export const categoryOptions = (categories, selected) =>
  categories
    .map((c) => `<option value="${c.id}" ${c.id === selected ? 'selected' : ''}>${esc(c.name)}</option>`)
    .join('');

/** Add / edit form. Pass a book to edit it, or nothing to create one. */
export async function bookForm(book, onSaved) {
  let categories;
  try {
    categories = await api.categories();
  } catch (error) {
    return toast(error.message, 'error');
  }
  const value = (key) => esc(book?.[key] ?? '');
  const { dialog, close } = openModal(book ? 'Edit Book' : 'Add Book', `
    <form novalidate>
      <label class="field">Book title * <input name="title" maxlength="300" required value="${value('title')}"></label>
      <label class="field">Author <input name="author" maxlength="300" value="${value('author')}"></label>
      <div class="field-row">
        <label class="field">Category <select name="category_id"><option value="">Uncategorized</option>${categoryOptions(categories, book?.category_id)}</select></label>
        <label class="field">Publication year <input name="publication_year" type="number" value="${value('publication_year')}"></label>
      </div>
      <div class="field-row">
        <label class="field">Reading status <select name="reading_status">
          ${STATUSES.map((s) => `<option ${book?.reading_status === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select></label>
        <label class="field">ISBN <input name="isbn" maxlength="20" value="${value('isbn')}"></label>
      </div>
      <label class="field">Cover image address <input name="cover_url" type="url" placeholder="https://" value="${value('cover_url')}"></label>
      <label class="field">Description <textarea name="description" rows="3" maxlength="5000">${value('description')}</textarea></label>
      <label class="field">Personal notes <textarea name="personal_notes" rows="3" maxlength="5000">${value('personal_notes')}</textarea></label>
      <div class="actions">
        <button type="button" class="button button-plain" data-close>Cancel</button>
        <button type="submit" class="button">${book ? 'Save changes' : 'Add book'}</button>
      </div>
    </form>`);

  const form = dialog.querySelector('form');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (!data.title.trim()) return fieldErrors(form, { title: 'Title is required.' });
    const button = form.querySelector('[type=submit]');
    button.disabled = true;
    try {
      const saved = book ? await api.updateBook(book.id, data) : await api.createBook(data);
      close();
      toast(book ? 'Changes saved.' : 'Book added to your library.');
      onSaved?.(saved);
    } catch (error) {
      fieldErrors(form, error.details);
      toast(error.message, 'error');
      button.disabled = false;
    }
  });
}

export async function deleteBook(book, onDeleted) {
  const confirmed = await confirmDialog('Delete book?', `"${book.title}" will be permanently removed from your library.`);
  if (!confirmed) return;
  try {
    await api.deleteBook(book.id);
    toast('Book deleted.');
    onDeleted?.();
  } catch (error) {
    toast(error.message, 'error');
  }
}

export async function toggleFavorite(book) {
  await api.setFavorite(book.id, !book.is_favorite);
  book.is_favorite = !book.is_favorite;
  toast(book.is_favorite ? 'Added to favorites.' : 'Removed from favorites. Still in your library.');
}

export const favoriteButton = (book) => `
  <button type="button" class="icon-button favorite ${book.is_favorite ? 'on' : ''}" data-action="favorite"
    aria-pressed="${book.is_favorite}" aria-label="${book.is_favorite ? 'Remove from' : 'Add to'} favorites: ${esc(book.title)}">${icon('heart')}</button>`;

export const statusSelect = (book) => `
  <select class="status-select" data-action="status" aria-label="Reading status of ${esc(book.title)}">
    ${STATUSES.map((s) => `<option ${book.reading_status === s ? 'selected' : ''}>${s}</option>`).join('')}
  </select>`;

export function bookDetails(book, onChange) {
  const rows = [
    ['Author', book.author || 'Unknown'],
    ['Published', book.publication_year ?? 'Unknown'],
    ['Category', book.category_name || 'Uncategorized'],
    ['Status', book.reading_status],
    ['ISBN', book.isbn || 'Not recorded'],
    ['Date added', formatDate(book.date_added)],
  ];
  const { dialog, close } = openModal(book.title, `
    <div class="details">
      ${cover(book, 'cover-large')}
      <dl>${rows.map(([label, value]) => `<dt>${label}</dt><dd>${esc(value)}</dd>`).join('')}</dl>
    </div>
    <h3>Description</h3><p class="prewrap">${esc(book.description || 'No description.')}</p>
    <h3>Personal notes</h3><p class="prewrap">${esc(book.personal_notes || 'No notes yet.')}</p>
    <div class="actions">
      <button type="button" class="button button-plain" data-close>Close</button>
      <button type="button" class="button" data-edit>Edit</button>
    </div>`, { wide: true });
  dialog.querySelector('[data-edit]').addEventListener('click', () => {
    close();
    bookForm(book, onChange);
  });
}

export function bookCard(book, actions) {
  return `
    <article class="book-card" data-id="${book.id}">
      ${cover(book)}
      <h3>${esc(book.title)}</h3>
      <p class="muted">${esc(book.author || 'Unknown author')}</p>
      <div class="card-actions">${actions}</div>
    </article>`;
}

/**
 * One delegated click/change listener for a list of saved books.
 * getBook(id) returns the record; refresh() reloads the list.
 */
export function bindBookActions(container, getBook, refresh) {
  const find = (event) => {
    const target = event.target.closest('[data-action]');
    const row = target?.closest('[data-id]');
    return row ? { target, book: getBook(Number(row.dataset.id)) } : {};
  };
  container.addEventListener('click', (event) => {
    const { target, book } = find(event);
    if (!book) return;
    const { action } = target.dataset;
    if (action === 'view') bookDetails(book, refresh);
    if (action === 'edit') bookForm(book, refresh);
    if (action === 'delete') deleteBook(book, refresh);
    if (action === 'favorite') busy(target, async () => { await toggleFavorite(book); await refresh(); });
  });
  container.addEventListener('change', (event) => {
    const { target, book } = find(event);
    if (!book || target.dataset.action !== 'status') return;
    busy(target, async () => {
      try {
        await api.updateBook(book.id, { reading_status: target.value });
        toast('Reading status updated.');
      } finally {
        await refresh();
      }
    });
  });
}
