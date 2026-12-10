const db = require('../config/db');
const CURRENT_USER_ID = require('../config/currentUser');
const { ApiError, ok } = require('../utils/http');

const CHOICES = {
  theme: ['light', 'dark', 'system'],
  accent: ['blue', 'peach', 'light-blue'],
  library_view: ['table', 'cards'],
};
const FLAGS = ['compact_mode', 'notifications_enabled', 'notify_success', 'notify_badge'];

exports.get = async (req, res) => {
  const { rows } = await db.query('SELECT * FROM user_settings WHERE user_id = $1', [CURRENT_USER_ID]);
  if (!rows[0]) throw new ApiError(404, 'Settings not found. Run "npm run db:seed".');
  ok(res, rows[0]);
};

exports.update = async (req, res) => {
  const body = req.body || {};
  const columns = [];
  const values = [];
  const errors = {};
  for (const [key, allowed] of Object.entries(CHOICES)) {
    if (body[key] === undefined) continue;
    if (!allowed.includes(body[key])) errors[key] = `Must be one of: ${allowed.join(', ')}.`;
    columns.push(key);
    values.push(body[key]);
  }
  for (const key of FLAGS) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== 'boolean') errors[key] = 'Must be true or false.';
    columns.push(key);
    values.push(body[key]);
  }
  if (Object.keys(errors).length) throw new ApiError(400, 'Invalid settings.', errors);
  if (!columns.length) throw new ApiError(400, 'No settings to update.');

  const assignments = columns.map((column, i) => `${column} = $${i + 1}`);
  const { rows } = await db.query(
    `UPDATE user_settings SET ${assignments.join(', ')}, updated_at = CURRENT_TIMESTAMP
     WHERE user_id = $${columns.length + 1} RETURNING *`,
    [...values, CURRENT_USER_ID]
  );
  if (!rows[0]) throw new ApiError(404, 'Settings not found. Run "npm run db:seed".');
  ok(res, rows[0], 'Settings saved.');
};
