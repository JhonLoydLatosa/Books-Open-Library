const path = require('path');
const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const db = require('./config/db');
const { ok } = require('./utils/http');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const { requireAuth } = require('./middleware/authMiddleware');

const app = express();
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy':
      "default-src 'self'; img-src 'self' data: http: https:; style-src 'self'; script-src 'self'; frame-ancestors 'none'",
  });
  next();
});

app.use('/api', cors({ origin: env.frontendOrigin }));
// Refuse cross-site writes: only JSON bodies are accepted for data changes.
app.use('/api', (req, res, next) => {
  const origin = req.get('origin');
  const sameOrigin = origin === `${req.protocol}://${req.get('host')}`;
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && origin && !sameOrigin && origin !== env.frontendOrigin) {
    return res.status(403).json({ success: false, error: { message: 'Origin not allowed.' } });
  }
  next();
});
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', async (req, res) => {
  await db.query('SELECT 1');
  ok(res, { database: 'connected' });
});
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/books', requireAuth, require('./routes/bookRoutes'));
app.use('/api/openlibrary', requireAuth, require('./routes/openLibraryRoutes'));
app.use('/api/search-history', requireAuth, require('./routes/searchHistoryRoutes'));
app.use('/api/favorites', requireAuth, require('./routes/favoriteRoutes'));
app.use('/api/categories', requireAuth, require('./routes/categoryRoutes'));
app.use('/api/dashboard', requireAuth, require('./routes/dashboardRoutes'));
app.use('/api/users', requireAuth, require('./routes/userRoutes'));
app.use('/api/settings', requireAuth, require('./routes/settingsRoutes'));
app.use('/api', notFound);

app.use(express.static(path.join(__dirname, '..', 'frontend')));
app.use(errorHandler);

module.exports = app;
