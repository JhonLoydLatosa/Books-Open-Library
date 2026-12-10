const db = require('../config/db');
const CURRENT_USER_ID = require('../config/currentUser');
const { ApiError, ok } = require('../utils/http');
const { text, isHttpUrl } = require('../utils/validate');

const FIELDS = 'id, full_name, email, profile_image, created_at, updated_at';
const DATA_IMAGE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;

exports.get = async (req, res) => {
  const { rows } = await db.query(`SELECT ${FIELDS} FROM users WHERE id = $1`, [CURRENT_USER_ID]);
  if (!rows[0]) throw new ApiError(404, 'Profile not found. Run "npm run db:seed".');
  ok(res, rows[0]);
};

exports.update = async (req, res) => {
  const body = req.body || {};
  const errors = {};
  const name = text(body.full_name, 'full_name', 100, errors);
  const email = text(body.email, 'email', 255, errors);
  const image = text(body.profile_image, 'profile_image', 700000, errors);
  if (!name) errors.full_name = errors.full_name || 'Name is required.';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.';
  if (image && !DATA_IMAGE.test(image) && !isHttpUrl(image)) errors.profile_image = 'Unsupported image.';
  if (Object.keys(errors).length) throw new ApiError(400, 'Please check the highlighted fields.', errors);

  const { rows } = await db.query(
    `UPDATE users SET full_name = $1, email = $2, profile_image = $3, updated_at = CURRENT_TIMESTAMP
     WHERE id = $4 RETURNING ${FIELDS}`,
    [name, email, image, CURRENT_USER_ID]
  );
  ok(res, rows[0], 'Profile saved.');
};
