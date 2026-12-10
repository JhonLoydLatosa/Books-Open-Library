import { api } from './api.js';
import { icon } from './icons.js';
import { esc, cover, empty, formatDate, latest, bookDetails, busy, toast } from './ui.js';

const CARDS = [
  ['total_books', 'Total Books', 'library', 'Everything in your library'],
  ['saved_books', 'Saved Books', 'bookmark', 'Saved from Open Library'],
  ['favorite_books', 'Favorite Books', 'heart', 'Marked as favorite'],
  ['reading_streak', 'Reading Streak', 'flame', 'Days in a row'],
];

export function init(root) {
  const stats = root.querySelector('#stats');
  const recent = root.querySelector('#recent-books');
  const activity = root.querySelector('#recent-activity');
  let books = [];

  const loadStats = latest(stats, api.stats, (data) => {
    stats.innerHTML = CARDS.map(([key, label, name, hint]) => `
      <article class="stat" data-stat="${key}">
        <span class="stat-icon">${icon(name)}</span>
        <div><p>${label}</p><strong>${data[key]}</strong><small>${hint}</small></div>
      </article>`).join('') + `
      <button type="button" class="button button-soft log-reading" ${data.read_today ? 'disabled' : ''}>
        ${data.read_today ? 'Reading logged for today' : 'I read today'}
      </button>`;
    stats.querySelector('.log-reading').addEventListener('click', (event) => busy(event.target, async () => {
      await api.logReading();
      toast('Reading logged for today.');
      await Promise.all([loadStats({ quiet: true }), loadActivity({ quiet: true })]);
    }));
  });

  const loadBooks = latest(recent, () => api.books({ sort: 'newest' }), (data) => {
    books = data.slice(0, 6);
    recent.innerHTML = books.length
      ? `<div class="shelf">${books.map((book) => `
          <button type="button" class="shelf-book" data-id="${book.id}">
            ${cover(book)}<span>${esc(book.title)}</span><small>${esc(book.author || 'Unknown author')}</small>
          </button>`).join('')}</div>`
      : empty('Your shelf is empty', 'Books you add will appear here.', '<a class="button" href="#/browse-books">Explore Books</a>');
  });

  const loadActivity = latest(activity, () => api.activity(8), (items) => {
    activity.innerHTML = items.length
      ? `<ul class="activity">${items.map((item) =>
          `<li>${esc(item.description)}<time>${formatDate(item.created_at, true)}</time></li>`).join('')}</ul>`
      : empty('No activity yet');
  });

  const refresh = () => Promise.all([loadStats(), loadBooks(), loadActivity()]);
  recent.addEventListener('click', (event) => {
    const item = event.target.closest('.shelf-book');
    if (item) bookDetails(books.find((book) => book.id === Number(item.dataset.id)), refresh);
  });
  return refresh();
}
