const { ApiError } = require('./http');
const { READING_STATUSES, parseId } = require('./validate');
const db = require('../config/db');
const CURRENT_USER_ID = require('../config/currentUser');

const BOOK_SELECT = `
  SELECT b.*, c.name AS category_name, (f.id IS NOT NULL) AS is_favorite
  FROM books b LEFT JOIN categories c ON c.id = b.category_id
  LEFT JOIN favorites f ON f.book_id = b.id AND f.user_id = $1`;

const SORTS = {
  newest: 'b.date_added DESC, b.id DESC', oldest: 'b.date_added ASC, b.id ASC',
  title: 'LOWER(b.title) ASC', author: 'LOWER(b.author) ASC NULLS LAST, LOWER(b.title)',
  year: 'b.publication_year DESC NULLS LAST, LOWER(b.title)',
};

async function listBooks(filters = {}) {
  const params = [CURRENT_USER_ID]; const where = [];
  const add = (value) => `$${params.push(value)}`;
  const search = typeof filters.search === 'string' ? filters.search.trim().slice(0, 200) : '';
  if (search) { const like = add(`%${search.replace(/[\\%_]/g, '\\$&')}%`); where.push(`(b.title ILIKE ${like} OR b.author ILIKE ${like})`); }
  if (filters.status) { if (!READING_STATUSES.includes(filters.status)) throw new ApiError(400, 'Invalid reading status.'); where.push(`b.reading_status = ${add(filters.status)}`); }
  if (filters.category) where.push(`b.category_id = ${add(parseId(filters.category, 'category'))}`);
  if (filters.favoritesOnly) where.push('f.id IS NOT NULL');
  const order = Object.hasOwn(SORTS, filters.sort) ? SORTS[filters.sort] : SORTS.newest;
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const { rows } = await db.query(`${BOOK_SELECT} ${clause} ORDER BY ${order}`, params);
  return rows;
}

async function findBook(id, client = db) {
  const { rows } = await client.query(`${BOOK_SELECT} WHERE b.id = $2`, [CURRENT_USER_ID, id]);
  if (!rows[0]) throw new ApiError(404, 'Book not found.');
  return rows[0];
}

const logActivity = (client, bookId, type, description) =>
  client.query('INSERT INTO activity_logs (user_id, book_id, activity_type, description) VALUES ($1, $2, $3, $4)',
    [CURRENT_USER_ID, bookId, type, description]);
module.exports = { listBooks, findBook, logActivity };
