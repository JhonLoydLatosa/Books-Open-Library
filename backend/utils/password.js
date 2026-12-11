const crypto = require('crypto');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password, encoded) {
  if (!encoded || typeof encoded !== 'string') return false;
  const parts = encoded.split('$');
  if (parts.length !== 3) return false;
  if (parts[0] !== 'scrypt') return false;
  const [, salt, stored] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const actual = Buffer.from(stored, 'hex');
  return actual.length === derived.length && crypto.timingSafeEqual(actual, derived);
}

module.exports = { hashPassword, verifyPassword };
