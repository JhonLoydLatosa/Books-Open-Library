const db = require('../config/db');
const CURRENT_USER_ID = require('../config/currentUser');
const { ok } = require('../utils/http');
const { parseId } = require('../utils/validate');
const { listBooks, findBook, logActivity } = require('../utils/bookQueries');

exports.list = async (req, res) =>
  ok(res, await listBooks({ search: req.query.search, sort: req.query.sort, favoritesOnly: true }));

exports.add = async (req, res) => {
  const bookId = parseId(req.params.bookId);
  const added = await db.transaction(async (client) => {
    const book = await findBook(bookId, client);
    const { rowCount } = await client.query(
      'INSERT INTO favorites (user_id, book_id) VALUES ($1, $2) ON CONFLICT (user_id, book_id) DO NOTHING',
      [CURRENT_USER_ID, bookId]
    );
    if (rowCount) await logActivity(client, bookId, 'favorite_added', `Added "${book.title}" to favorites`);
    return rowCount > 0;
  });
  ok(res, { bookId, is_favorite: true }, 'Added to favorites.', added ? 201 : 200);
};

exports.remove = async (req, res) => {
  const bookId = parseId(req.params.bookId);
  await db.transaction(async (client) => {
    const book = await findBook(bookId, client);
    const { rowCount } = await client.query('DELETE FROM favorites WHERE user_id = $1 AND book_id = $2', [CURRENT_USER_ID, bookId]);
    if (rowCount) await logActivity(client, bookId, 'favorite_removed', `Removed "${book.title}" from favorites`);
  });
  ok(res, { bookId, is_favorite: false }, 'Removed from favorites. The book is still in your library.');
};
