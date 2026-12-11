import { api } from './api.js';
import { esc, cover, empty, loading, showError, toast, openModal, categoryOptions } from './ui.js';

// Kept while the app is open so results survive switching pages.
const memory = { values: null };

export async function init(root) {
  const form = root.querySelector('#search-form');
  const results = root.querySelector('#results');
  const count = root.querySelector('#result-count');
  const more = root.querySelector('#load-more');
  let books = [];
  let categories = [];
  let page = 1;
  let controller;

  const saveLabel = (book) => (book.saved_id ? 'Saved in Library' : 'Add to My Library');

  function render() {
    results.innerHTML = `<div class="book-grid">${books.map((book, index) => `
      <article class="book-card" data-index="${index}">
        ${cover(book)}
        <h3>${esc(book.title)}</h3>
        <p class="muted">${esc(book.author || 'Unknown author')}</p>
        <p class="muted">${book.publication_year ?? 'Year unknown'}</p>
        <div class="card-actions">
          <button type="button" class="button button-soft" data-action="view">Details</button>
          <button type="button" class="button" data-action="add" ${book.saved_id ? 'disabled' : ''}>${saveLabel(book)}</button>
        </div>
      </article>`).join('')}</div>`;
  }

  async function search(nextPage = 1) {
    const values = Object.fromEntries(new FormData(form));
    const term = values.q.trim();
    if (term.length < 2) return toast('Enter at least 2 characters to search.', 'error');
    if (values.year_from && values.year_to && Number(values.year_from) > Number(values.year_to)) {
      return toast('"Year from" must not be later than "Year to".', 'error');
    }
    memory.values = values;
    controller?.abort();
    controller = new AbortController();
    if (nextPage === 1) {
      loading(results);
      count.textContent = '';
    }
    more.hidden = true;
    more.disabled = false;
    try {
      const data = await api.search({ ...values, q: term, page: nextPage }, controller.signal);
      page = nextPage;
      books = nextPage === 1 ? data.books : books.concat(data.books);
      count.textContent = books.length ? `Showing ${books.length} of ${data.total.toLocaleString()} results` : '';
      if (books.length) render();
      else results.innerHTML = empty('No books found', 'Try a different spelling or fewer filters.');
      more.hidden = !data.has_more;
    } catch (error) {
      if (error.name === 'AbortError') return;
      if (nextPage === 1) showError(results, error, () => search(1));
      else { toast(error.message, 'error'); more.hidden = false; }
    }
  }

  async function add(book, categoryId, button) {
    button.disabled = true;
    button.textContent = 'Saving…';
    // A missing description should never stop a book from being saved.
    const work = book.open_library_key.endsWith('W') ? await api.work(book.open_library_key).catch(() => null) : null;
    const suggested = categories.find((c) => c.name === (book.suggested_category || work?.suggested_category));
    try {
      const saved = await api.createBook({
        open_library_key: book.open_library_key,
        title: book.title,
        author: book.author,
        publication_year: book.publication_year,
        cover_url: book.cover_url,
        isbn: /^[0-9Xx -]{10,20}$/.test(book.isbn || '') ? book.isbn : null,
        description: work?.description ?? null,
        category_id: categoryId === undefined ? suggested?.id ?? null : categoryId,
      });
      book.saved_id = saved.id;
      toast(`"${book.title}" added to My Library.`);
    } catch (error) {
      if (error.status === 409) book.saved_id = error.details?.id ?? true;
      toast(error.message, 'error');
    }
    button.disabled = Boolean(book.saved_id);
    button.textContent = saveLabel(book);
    render();
  }

  function details(book) {
    const suggested = categories.find((c) => c.name === book.suggested_category);
    const { dialog } = openModal(book.title, `
      <div class="details">
        ${cover(book, 'cover-large')}
        <dl>
          <dt>Author</dt><dd>${esc(book.author || 'Unknown')}</dd>
          <dt>First published</dt><dd>${book.publication_year ?? 'Unknown'}</dd>
          <dt>Editions</dt><dd>${book.edition_count ?? 'Unknown'}</dd>
          <dt>ISBN</dt><dd>${esc(book.isbn || 'Not listed')}</dd>
        </dl>
      </div>
      <h3>Description</h3><div data-description class="prewrap"></div>
      <p data-edition class="muted"></p>
      <label class="field">Category <select data-category><option value="">Uncategorized</option>${categoryOptions(categories, suggested?.id)}</select></label>
      <div class="actions">
        <a href="https://openlibrary.org/${book.open_library_key.endsWith('W') ? 'works' : 'books'}/${esc(book.open_library_key)}" target="_blank" rel="noopener">View on Open Library</a>
        <button type="button" class="button" data-add ${book.saved_id ? 'disabled' : ''}>${saveLabel(book)}</button>
      </div>`, { wide: true });

    const description = dialog.querySelector('[data-description]');
    if (book.open_library_key.endsWith('W')) {
      loading(description);
      api.work(book.open_library_key)
        .then((work) => { description.textContent = work.description || 'No description available.'; })
        .catch((error) => { description.textContent = error.message; });
    }
    if (book.edition_key) {
      api.edition(book.edition_key)
        .then((edition) => {
          dialog.querySelector('[data-edition]').textContent = [
            edition.publishers.join(', '), edition.publish_date, edition.pages && `${edition.pages} pages`,
          ].filter(Boolean).join(' · ');
        })
        .catch(() => { /* edition details are optional */ });
    }
    dialog.querySelector('[data-add]').addEventListener('click', (event) => {
      const chosen = dialog.querySelector('[data-category]').value;
      add(book, chosen ? Number(chosen) : null, event.target);
    });
  }

  form.addEventListener('submit', (event) => { event.preventDefault(); search(1); });
  form.addEventListener('change', (event) => { if (event.target.name !== 'q' && form.q.value.trim().length >= 2) search(1); });
  more.addEventListener('click', () => { more.disabled = true; search(page + 1); });
  results.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const book = books[button.closest('[data-index]').dataset.index];
    if (button.dataset.action === 'view') details(book);
    else add(book, undefined, button);
  });

  results.innerHTML = empty('Find your next book', 'Search millions of records on Open Library.');
  categories = await api.categories().catch(() => []);
  const history = root.querySelector('#search-history');
  async function renderHistory() {
    const items = await api.searchHistory();
    history.innerHTML = items.length
      ? `<div class="panel search-history"><div class="section-head"><h3>Recent searches</h3><button type="button" class="button button-soft" data-clear-history>Clear</button></div><div class="actions">${items.slice(0, 8).map((item) => `<button type="button" class="button button-soft" data-history-query="${esc(item.query)}">${esc(item.query)}</button>`).join('')}</div></div>`
      : '';
  }
  history.addEventListener('click', async (event) => {
    if (event.target.matches('[data-clear-history]')) {
      await api.clearSearchHistory();
      await renderHistory();
      return;
    }
    const query = event.target.closest('[data-history-query]');
    if (query) {
      form.elements.q.value = query.dataset.historyQuery;
      await search(1);
    }
  });
  await renderHistory();
  if (memory.values) {
    for (const [name, value] of Object.entries(memory.values)) form.elements[name].value = value;
    await search(1);
  }
}
