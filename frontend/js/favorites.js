import { api } from './api.js';
import { empty, latest, debounce, bookCard, bindBookActions, favoriteButton } from './ui.js';

export function init(root) {
  const list = root.querySelector('#favorite-list');
  const search = root.querySelector('#favorite-search');
  let books = [];

  const load = latest(list, () => api.favorites({ search: search.value }), (data) => {
    books = data;
    if (books.length) {
      list.innerHTML = `<div class="book-grid">${books.map((book) => bookCard(book, `
        <button type="button" class="button button-soft" data-action="view">View Details</button>
        ${favoriteButton(book)}`)).join('')}</div>`;
    } else if (search.value) {
      list.innerHTML = empty('No matching favorites', 'Try another title or author.');
    } else {
      list.innerHTML = empty('No favorites yet', 'Select the heart on a book in My Library.', '<a class="button" href="#/my-library">Go to My Library</a>');
    }
  });
  const refresh = () => load({ quiet: true });

  search.addEventListener('input', debounce(refresh));
  bindBookActions(list, (id) => books.find((book) => book.id === id), refresh);
  return load();
}
