import { api } from './api.js';
import {
  state, esc, cover, empty, formatDate, latest, debounce, bookCard, bookForm, bindBookActions,
  favoriteButton, statusSelect, categoryOptions,
} from './ui.js';

const rowButtons = `
  <button type="button" class="button button-small button-soft" data-action="view">View</button>
  <button type="button" class="button button-small" data-action="edit">Edit</button>
  <button type="button" class="button button-small button-danger" data-action="delete">Delete</button>`;

const table = (books) => `
  <div class="table-wrap">
    <table>
      <thead><tr><th>Cover</th><th>Title</th><th>Author</th><th>Category</th><th>Date Added</th><th>Reading Status</th><th>Actions</th></tr></thead>
      <tbody>${books.map((book) => `
        <tr data-id="${book.id}">
          <td>${cover(book, 'cover-small')}</td>
          <td><strong>${esc(book.title)}</strong></td>
          <td>${esc(book.author || 'Unknown')}</td>
          <td>${esc(book.category_name || 'Uncategorized')}</td>
          <td>${formatDate(book.date_added)}</td>
          <td>${statusSelect(book)}</td>
          <td><div class="row-actions">${favoriteButton(book)}${rowButtons}</div></td>
        </tr>`).join('')}
      </tbody>
    </table>
  </div>`;

const cards = (books) => `<div class="book-grid">${books.map((book) =>
  bookCard(book, `${statusSelect(book)}${favoriteButton(book)}${rowButtons}`)).join('')}</div>`;

export async function init(root) {
  const list = root.querySelector('#library-list');
  const count = root.querySelector('#library-count');
  const search = root.querySelector('#library-search');
  const status = root.querySelector('#library-status');
  const category = root.querySelector('#library-category');
  const sort = root.querySelector('#library-sort');
  let books = [];

  const load = latest(
    list,
    () => api.books({ search: search.value, status: status.value, category: category.value, sort: sort.value }),
    (data) => {
      books = data;
      count.textContent = `${books.length} ${books.length === 1 ? 'book' : 'books'}`;
      if (books.length) list.innerHTML = state.settings.library_view === 'cards' ? cards(books) : table(books);
      else if (search.value || status.value || category.value) list.innerHTML = empty('No matching books', 'Change your search or filters.');
      else list.innerHTML = empty('Your library is empty', 'Add a book manually or find one in Browse Books.');
    }
  );
  const refresh = () => load({ quiet: true });

  search.addEventListener('input', debounce(refresh));
  [status, category, sort].forEach((select) => select.addEventListener('change', refresh));
  root.querySelector('#add-book').addEventListener('click', () => bookForm(null, refresh));
  bindBookActions(list, (id) => books.find((book) => book.id === id), refresh);

  api.categories()
    .then((items) => category.insertAdjacentHTML('beforeend', categoryOptions(items)))
    .catch(() => { /* the list below reports connection errors */ });
  await load();
}
