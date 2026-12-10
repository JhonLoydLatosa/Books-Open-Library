const { ApiError } = require('./http');

const READING_STATUSES = ['Want to Read', 'Currently Reading', 'Completed'];

function parseId(value, label = 'book') {
  if (!/^[1-9]\d{0,8}$/.test(String(value))) throw new ApiError(400, `Invalid ${label} ID.`);
  return Number(value);
}

function text(value, field, max, errors) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    errors[field] = 'Must be text.';
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length > max) errors[field] = `Must be ${max} characters or fewer.`;
  return trimmed || null;
}

function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

/**
 * Validate a book payload. With partial = true only the supplied fields are
 * checked and returned (used for updates). Unknown fields are ignored.
 */
function validateBook(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'A JSON object is required.');
  }
  const errors = {};
  const book = {};
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key);
  const wants = (key) => !partial || has(key);

  if (wants('title')) {
    book.title = text(body.title, 'title', 300, errors);
    if (!book.title && !errors.title) errors.title = 'Title is required.';
  }
  for (const [field, max] of [['author', 300], ['description', 5000], ['personal_notes', 5000]]) {
    if (wants(field)) book[field] = text(body[field], field, max, errors);
  }
  if (wants('isbn')) {
    const isbn = text(body.isbn, 'isbn', 20, errors);
    if (isbn && !/^[0-9Xx -]{10,20}$/.test(isbn)) errors.isbn = 'Enter a 10 or 13 digit ISBN.';
    book.isbn = isbn;
  }
  if (wants('cover_url')) {
    const url = text(body.cover_url, 'cover_url', 1000, errors);
    if (url && !isHttpUrl(url)) errors.cover_url = 'Must be an http or https address.';
    book.cover_url = url;
  }
  if (wants('publication_year')) {
    const raw = body.publication_year;
    if (raw === null || raw === undefined || raw === '') {
      book.publication_year = null;
    } else {
      const year = Number(raw);
      if (!Number.isInteger(year) || year < -3000 || year > new Date().getFullYear() + 1) {
        errors.publication_year = 'Enter a valid year.';
      }
      book.publication_year = year;
    }
  }
  if (wants('category_id')) {
    const raw = body.category_id;
    if (raw === null || raw === undefined || raw === '') book.category_id = null;
    else if (/^[1-9]\d{0,8}$/.test(String(raw))) book.category_id = Number(raw);
    else errors.category_id = 'Invalid category.';
  }
  if (has('reading_status') && body.reading_status !== '') {
    if (!READING_STATUSES.includes(body.reading_status)) errors.reading_status = 'Invalid reading status.';
    book.reading_status = body.reading_status;
  }
  // The Open Library identifier can only be set when a book is created.
  if (!partial) {
    const key = text(body.open_library_key, 'open_library_key', 40, errors);
    if (key && !/^OL\d+[WM]$/.test(key)) errors.open_library_key = 'Invalid Open Library identifier.';
    book.open_library_key = key;
  }

  if (Object.keys(errors).length) throw new ApiError(400, 'Please check the highlighted fields.', errors);
  if (partial && !Object.keys(book).length) throw new ApiError(400, 'No fields to update.');
  return book;
}

module.exports = { READING_STATUSES, parseId, validateBook, text, isHttpUrl };
