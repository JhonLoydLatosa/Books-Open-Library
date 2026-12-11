const router = require('express').Router();
const db = require('../config/db');
const { ok } = require('../utils/http');

router.get('/', async (req, res) => {
  const { rows } = await db.query(
    'SELECT id, query, filters, created_at FROM search_history WHERE user_id=$1 ORDER BY created_at DESC, id DESC LIMIT 50',
    [req.user.id]
  );
  ok(res, rows);
});

router.delete('/', async (req, res) => {
  await db.query('DELETE FROM search_history WHERE user_id=$1', [req.user.id]);
  ok(res, { cleared: true });
});

module.exports = router;
