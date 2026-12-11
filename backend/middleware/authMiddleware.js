const crypto = require('crypto');
const db = require('../config/db');
const { ApiError } = require('../utils/http');

function getCookie(req, name) {
  const pair = (req.headers.cookie || '').split(';').map((item) => item.trim()).find((item) => item.startsWith(`${name}=`));
  return pair ? decodeURIComponent(pair.slice(name.length + 1)) : null;
}

async function requireAuth(req, res, next) {
  const token = getCookie(req, 'cahier_session');
  if (!token) throw new ApiError(401, 'Please sign in to continue.');
  const { rows } = await db.query(
    `SELECT u.id, u.full_name, u.email, u.profile_image
     FROM auth_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id = $1 AND s.expires_at > CURRENT_TIMESTAMP`,
    [crypto.createHash('sha256').update(token).digest('hex')]
  );
  if (!rows[0]) throw new ApiError(401, 'Your session has expired. Please sign in again.');
  req.user = rows[0];
  next();
}

module.exports = { requireAuth, getCookie };
