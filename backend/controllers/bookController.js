const db = require('../config/db');
const { ApiError, ok } = require('../utils/http');
const { parseId, validateBook } = require('../utils/validate');
const { listBooks, findBook, logActivity } = require('../utils/bookQueries');

exports.list = async (req, res) => ok(res, await listBooks(req.query));
exports.get = async (req, res) => ok(res, await findBook(parseId(req.params.id)));

exports.create = async (req, res) => {
  const book = validateBook(req.body);
  if (!book.reading_status) delete book.reading_status;
  const columns = Object.keys(book);
  const placeholders = columns.map((_, i) => `$${i + 1}`);
  const created = await db.transaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO books (${columns.join(', ')}) VALUES (${placeholders.join(', ')})
       ON CONFLICT (open_library_key) DO NOTHING RETURNING id`,
      Object.values(book)
    );
    if (!rows[0]) {
      const existing = await client.query('SELECT id FROM books WHERE open_library_key = $1', [book.open_library_key]);
      throw new ApiError(409, 'This book is already in your library.', { id: existing.rows[0]?.id });
    }
    await logActivity(client, rows[0].id, 'book_added', `Added "${book.title}" to your library`);
    return findBook(rows[0].id, client);
  });
  ok(res, created, 'Book added to your library.', 201);
};

exports.update = async (req, res) => {
  const id = parseId(req.params.id);
  const changes = validateBook(req.body, { partial: true });
  const columns = Object.keys(changes);
  const assignments = columns.map((column, i) => `${column} = $${i + 1}`);
  const updated = await db.transaction(async (client) => {
    const before = await client.query('SELECT reading_status FROM books WHERE id = $1 FOR UPDATE', [id]);
    if (!before.rows[0]) throw new ApiError(404, 'Book not found.');
    await client.query(
      `UPDATE books SET ${assignments.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${columns.length + 1}`,
      [...Object.values(changes), id]
    );
    const book = await findBook(id, client);
    if (changes.reading_status && changes.reading_status !== before.rows[0].reading_status) {
      await logActivity(client, id, 'status_changed', `Marked "${book.title}" as ${book.reading_status}`);
    } else await logActivity(client, id, 'book_updated', `Updated "${book.title}"`);
    return book;
  });
  ok(res, updated, 'Changes saved.');
};

exports.remove = async (req, res) => {
  const id = parseId(req.params.id);
  await db.transaction(async (client) => {
    const { rows } = await client.query('DELETE FROM books WHERE id = $1 RETURNING title', [id]);
    if (!rows[0]) throw new ApiError(404, 'Book not found.');
    await logActivity(client, null, 'book_deleted', `Removed "${rows[0].title}" from your library`);
  });
  ok(res, { id }, 'Book deleted.');
};
