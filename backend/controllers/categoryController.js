const db = require('../config/db');
const { ApiError, ok } = require('../utils/http');
const { parseId } = require('../utils/validate');
const { listBooks } = require('../utils/bookQueries');

exports.list = async (req, res) => {
  const { rows } = await db.query(
    `SELECT c.id, c.name, c.description, COUNT(b.id)::int AS book_count
     FROM categories c LEFT JOIN books b ON b.category_id = c.id AND b.user_id = $1
     WHERE EXISTS (SELECT 1 FROM books ub WHERE ub.category_id=c.id AND ub.user_id=$1) OR c.id IS NOT NULL
     GROUP BY c.id ORDER BY c.id`
    ,[req.user.id]
  );
  ok(res, rows);
};

exports.books = async (req, res) => {
  const id = parseId(req.params.id, 'category');
  const { rows } = await db.query('SELECT id, name, description FROM categories WHERE id = $1', [id]);
  if (!rows[0]) throw new ApiError(404, 'Category not found.');
  const { search, status, sort } = req.query;
  ok(res, { category: rows[0], books: await listBooks({ search, status, sort, category: id }, req.user.id) });
};
