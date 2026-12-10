import { api } from './api.js';
import { icon } from './icons.js';
import { esc, empty, latest, debounce, bookCard, bindBookActions, favoriteButton } from './ui.js';

function showGrid(root) {
  const grid = root.querySelector('#category-grid');
  return latest(grid, api.categories, (categories) => {
    grid.innerHTML = `<div class="category-grid">${categories.map((c) => `
      <a class="category-card" href="#/categories/${c.id}">
        <span class="category-icon">${icon(c.name)}</span>
        <strong>${esc(c.name)}</strong>
        <span class="muted">${c.book_count} ${c.book_count === 1 ? 'book' : 'books'}</span>
      </a>`).join('')}</div>`;
  })();
}

function showCategory(root, id) {
  root.querySelector('#category-grid').hidden = true;
  root.querySelector('#category-view').hidden = false;
  const list = root.querySelector('#category-books');
  const search = root.querySelector('#category-search');
  const status = root.querySelector('#category-status');
  let books = [];

  const load = latest(list, () => api.categoryBooks(id, { search: search.value, status: status.value }), (data) => {
    books = data.books;
    root.querySelector('#category-name').textContent = data.category.name;
    list.innerHTML = books.length
      ? `<div class="book-grid">${books.map((book) => bookCard(book, `
          <button type="button" class="button button-soft" data-action="view">View</button>
          <button type="button" class="button" data-action="edit">Edit</button>
          ${favoriteButton(book)}`)).join('')}</div>`
      : empty('No books here', search.value || status.value ? 'Change your search or filter.' : 'Assign a category when editing a book in My Library.');
  });
  const refresh = () => load({ quiet: true });

  search.addEventListener('input', debounce(refresh));
  status.addEventListener('change', refresh);
  bindBookActions(list, (bookId) => books.find((book) => book.id === bookId), refresh);
  return load();
}

export const init = (root, id) => (id ? showCategory(root, encodeURIComponent(id)) : showGrid(root));
