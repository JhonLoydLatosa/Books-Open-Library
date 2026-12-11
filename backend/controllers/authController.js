const db = require('../config/db');
const { ApiError, ok } = require('../utils/http');
const { text } = require('../utils/validate');
const { hashPassword, verifyPassword } = require('../utils/password');
const crypto = require('crypto');
const env = require('../config/env');

const USER_FIELDS = 'id, full_name, email, profile_image';

async function createSession(res, user, remember) {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const expires = remember ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  await db.query(
    'INSERT INTO auth_sessions (id, user_id, remember, expires_at) VALUES ($1, $2, $3, $4)',
    [tokenHash, user.id, remember, expires]
  );
  const attributes = [
    `cahier_session=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
  ];
  if (remember) attributes.push(`Expires=${expires.toUTCString()}`);
  if (env.production) attributes.push('Secure');
  res.setHeader('Set-Cookie', attributes.join('; '));
  return user;
}

exports.login = async (req, res) => {
  const body = req.body || {};
  const errors = {};
  const email = text(body.email, 'email', 255, errors)?.toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.';
  if (!password) errors.password = 'Password is required.';
  if (Object.keys(errors).length) throw new ApiError(400, 'Please check the highlighted fields.', errors);

  const { rows } = await db.query(
    `SELECT ${USER_FIELDS}, password_hash FROM users WHERE LOWER(email) = $1`,
    [email]
  );
  const user = rows[0];
  if (!user || !verifyPassword(password, user.password_hash)) {
    throw new ApiError(401, 'Invalid email or password.', {
      email: 'Check your email and password.',
      password: 'Check your email and password.',
    });
  }
  delete user.password_hash;
  await createSession(res, user, Boolean(body.remember));
  ok(res, user, 'Signed in successfully.');
};

exports.register = async (req, res) => {
  const body = req.body || {};
  const errors = {};
  const fullName = text(body.full_name, 'full_name', 100, errors);
  const email = text(body.email, 'email', 255, errors)?.toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const confirmPassword = typeof body.confirm_password === 'string' ? body.confirm_password : '';
  if (!fullName) errors.full_name = 'Full name is required.';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.';
  if (password.length < 8) errors.password = 'Password must be at least 8 characters.';
  if (confirmPassword !== password) errors.confirm_password = 'Passwords do not match.';
  if (Object.keys(errors).length) throw new ApiError(400, 'Please check the highlighted fields.', errors);

  try {
    const result = await db.transaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO users (full_name, email, password_hash)
         VALUES ($1, $2, $3)
         RETURNING ${USER_FIELDS}`,
        [fullName, email, hashPassword(password)]
      );
      const user = inserted.rows[0];
      await client.query('INSERT INTO user_settings (user_id) VALUES ($1)', [user.id]);
      return user;
    });
    await createSession(res, result, Boolean(body.remember));
    ok(res, result, 'Account created successfully.', 201);
  } catch (error) {
    if (error.code === '23505') {
      throw new ApiError(409, 'An account with that email already exists.', {
        email: 'This email is already registered.',
      });
    }
    throw error;
  }
};

exports.me = async (req, res) => ok(res, req.user);

exports.logout = async (req, res) => {
  const { getCookie } = require('../middleware/authMiddleware');
  const token = getCookie(req, 'cahier_session');
  if (token) {
    await db.query('DELETE FROM auth_sessions WHERE id = $1',
      [crypto.createHash('sha256').update(token).digest('hex')]);
  }
  res.setHeader('Set-Cookie', 'cahier_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
  ok(res, { logged_out: true }, 'Logged out.');
};

exports.forgotPassword = async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, 'Enter a valid email address.', { email: 'Enter a valid email address.' });
  }
  const { rows } = await db.query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
  if (rows[0]) {
    const raw = crypto.randomBytes(32).toString('hex');
    const hash = crypto.createHash('sha256').update(raw).digest('hex');
    await db.query(
      'INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
      [hash, rows[0].id, new Date(Date.now() + 60 * 60 * 1000)]
    );
    const resetUrl = `${env.frontendOrigin}/reset-password.html?token=${encodeURIComponent(raw)}`;
    // A mail provider is not bundled; expose the link only in development.
    if (!env.production) console.log(`Password reset link: ${resetUrl}`);
  }
  ok(res, { sent: true }, 'If that email is registered, a reset link has been sent.');
};

exports.resetPassword = async (req, res) => {
  const token = typeof req.body?.token === 'string' ? req.body.token : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (password.length < 8) throw new ApiError(400, 'Password must be at least 8 characters.', { password: 'Use at least 8 characters.' });
  if (!token) throw new ApiError(400, 'Invalid or expired reset link.');
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const reset = await db.transaction(async (client) => {
    const { rows } = await client.query(
      `SELECT user_id FROM password_reset_tokens
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > CURRENT_TIMESTAMP`,
      [hash]
    );
    if (!rows[0]) throw new ApiError(400, 'Invalid or expired reset link.');
    await client.query(
      'UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [hashPassword(password), rows[0].user_id]
    );
    await client.query('UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE token_hash = $1', [hash]);
    await client.query('DELETE FROM auth_sessions WHERE user_id = $1', [rows[0].user_id]);
  });
  ok(res, { reset: true }, 'Password reset successfully. Please sign in.');
};

exports.googleStart = async (req, res) => {
  if (!env.googleClientId) throw new ApiError(503, 'Google Sign-In is not configured.');
  const state = crypto.randomBytes(24).toString('hex');
  const params = new URLSearchParams({
    client_id: env.googleClientId,
    redirect_uri: `${env.frontendOrigin}/api/auth/google/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
  });
  res.setHeader('Set-Cookie', `google_oauth_state=${encodeURIComponent(state)}; HttpOnly; SameSite=Lax; Path=/api/auth/google/callback; Max-Age=600`);
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
};

exports.googleCallback = async (req, res) => {
  if (!env.googleClientId || !env.googleClientSecret) throw new ApiError(503, 'Google Sign-In is not configured.');
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const { getCookie } = require('../middleware/authMiddleware');
  if (req.query.state !== getCookie(req, 'google_oauth_state')) {
    return res.redirect(`${env.frontendOrigin}/login.html?error=Invalid%20authentication%20state`);
  }
  if (!code) return res.redirect(`${env.frontendOrigin}/login.html?error=Google%20authentication%20was%20cancelled`);
  const redirectUri = `${env.frontendOrigin}/api/auth/google/callback`;
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.googleClientId,
      client_secret: env.googleClientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const tokenPayload = await tokenResponse.json();
  if (!tokenResponse.ok || !tokenPayload.id_token) {
    return res.redirect(`${env.frontendOrigin}/login.html?error=Google%20authentication%20failed`);
  }
  const userInfoResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${tokenPayload.access_token}` },
  });
  const profile = await userInfoResponse.json();
  if (!userInfoResponse.ok || !profile.sub || !profile.email) {
    return res.redirect(`${env.frontendOrigin}/login.html?error=Could%20not%20read%20your%20Google%20profile`);
  }
  const email = profile.email.trim().toLowerCase();
  const fullName = (profile.name || email.split('@')[0]).slice(0, 100);
  const image = profile.picture || null;
  const result = await db.transaction(async (client) => {
    const existingGoogle = await client.query(`SELECT ${USER_FIELDS} FROM users WHERE google_sub = $1`, [profile.sub]);
    if (existingGoogle.rows[0]) {
      await client.query('UPDATE users SET full_name=$1, email=$2, profile_image=$3, updated_at=CURRENT_TIMESTAMP WHERE id=$4',
        [fullName, email, image, existingGoogle.rows[0].id]);
      return { ...existingGoogle.rows[0], full_name: fullName, email, profile_image: image };
    }
    const existingEmail = await client.query(`SELECT ${USER_FIELDS} FROM users WHERE LOWER(email)=$1`, [email]);
    if (existingEmail.rows[0]) {
      await client.query('UPDATE users SET google_sub=$1, full_name=$2, profile_image=$3, updated_at=CURRENT_TIMESTAMP WHERE id=$4',
        [profile.sub, fullName, image, existingEmail.rows[0].id]);
      return { ...existingEmail.rows[0], full_name: fullName, profile_image: image };
    }
    const inserted = await client.query(
      `INSERT INTO users (full_name,email,profile_image,google_sub) VALUES ($1,$2,$3,$4) RETURNING ${USER_FIELDS}`,
      [fullName, email, image, profile.sub]
    );
    await client.query('INSERT INTO user_settings (user_id) VALUES ($1)', [inserted.rows[0].id]);
    return inserted.rows[0];
  });
  await createSession(res, result, true);
  res.redirect(`${env.frontendOrigin}/app.html#/dashboard`);
};
