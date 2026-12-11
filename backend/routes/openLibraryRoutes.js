const router = require('express').Router();
const db = require('../config/db');
const openLibrary = require('../services/openLibraryService');
const { ApiError, ok } = require('../utils/http');

const one = (value) => (typeof value === 'string' ? value.trim() : '');
const year = (value) => (/^\d{3,4}$/.test(one(value)) ? one(value) : '');

router.get('/search', async (req, res) => {
  const term = one(req.query.q).slice(0, 200);
  if (term.length < 2) throw new ApiError(400, 'Enter at least 2 characters to search.');
  const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), 100);
  const limit = 20;

  const result = await openLibrary.search({
    term,
    type: one(req.query.type),
    sort: one(req.query.sort),
    language: /^[a-z]{3}$/.test(one(req.query.language)) ? one(req.query.language) : '',
    yearFrom: year(req.query.year_from),
    yearTo: year(req.query.year_to),
    page,
    limit,
  });

  // Mark results that are already saved. Nothing is written to the database here.
  const keys = result.books.map((book) => book.open_library_key);
  const { rows } = await db.query(
    'SELECT id, open_library_key FROM books WHERE user_id = $1 AND open_library_key = ANY($2)',
    [req.user.id, keys]
  );
  const saved = new Map(rows.map((row) => [row.open_library_key, row.id]));
  const books = result.books.map((book) => ({ ...book, saved_id: saved.get(book.open_library_key) ?? null }));
  await db.query(
    'INSERT INTO search_history (user_id, query, filters) VALUES ($1, $2, $3)',
    [req.user.id, term, JSON.stringify({ type: one(req.query.type), sort: one(req.query.sort), language: one(req.query.language), year_from: year(req.query.year_from), year_to: year(req.query.year_to) })]
  );

  ok(res, { books, total: result.total, page, has_more: page * limit < result.total });
});

router.get('/book/:workId', async (req, res) => {
  if (!/^OL\d+W$/.test(req.params.workId)) throw new ApiError(400, 'Invalid work ID.');
  ok(res, await openLibrary.getWork(req.params.workId));
});

router.get('/edition/:editionId', async (req, res) => {
  if (!/^OL\d+M$/.test(req.params.editionId)) throw new ApiError(400, 'Invalid edition ID.');
  ok(res, await openLibrary.getEdition(req.params.editionId));
});

module.exports = router;
