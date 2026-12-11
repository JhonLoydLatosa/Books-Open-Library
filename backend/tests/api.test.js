/*
 * API tests. They use a separate database (<DB_NAME>_test) that is recreated on
 * each run, so your library is never touched. Open Library is replaced with a
 * small fixture, so these tests do not need an internet connection.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { execFileSync } = require('child_process');
const { Client } = require('pg');

require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
process.env.DB_NAME = `${process.env.DB_NAME || 'cahier_db'}_test`;

const realFetch = global.fetch;
let openLibraryDown = false;
global.fetch = async (input, options) => {
  const url = new URL(input);
  if (url.hostname !== 'openlibrary.org') return realFetch(input, options);
  if (openLibraryDown) throw new Error('simulated network failure');
  if (url.pathname === '/search.json') {
    return Response.json({
      numFound: 1,
      docs: [{ key: '/works/OL1W', title: 'Fixture Book', author_name: ['Test Author'], first_publish_year: 2001, cover_i: 42, subject: ['Fantasy fiction'] }],
    });
  }
  return Response.json({ title: 'Fixture Book', description: { value: 'From the fixture.' } });
};

let server;
let base;
let db;
let cookie = '';
let testUser;

async function call(method, url, body) {
  const response = await realFetch(base + url, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = response.headers.get('set-cookie');
  if (setCookie) cookie = setCookie.split(';')[0];
  return { status: response.status, ...(await response.json()) };
}

test.before(async () => {
  const env = require('../config/env');
  const admin = new Client({ ...env.db, database: 'postgres' });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${admin.escapeIdentifier(env.db.database)} WITH (FORCE)`);
  await admin.end();
  for (const script of ['initDatabase.js', 'seedDatabase.js']) {
    execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', script)], { env: process.env });
  }
  db = require('../config/db');
  server = require('../app').listen(0);
  base = `http://localhost:${server.address().port}/api`;
  const registered = await call('POST', '/auth/register', {
    full_name: 'Test Reader',
    email: 'test@example.com',
    password: 'password123',
    confirm_password: 'password123',
  });
  testUser = registered.data;
});

test.after(async () => {
  server.close();
  await db.pool.end();
});

test('connects to PostgreSQL with seeded data', async () => {
  assert.equal((await call('GET', '/health')).data.database, 'connected');
  assert.equal((await call('GET', '/categories')).data.length, 8);
  assert.equal((await call('GET', '/books')).data.length, 0);
});

test('searches Open Library without saving anything', async () => {
  const result = await call('GET', '/openlibrary/search?q=fixture');
  assert.equal(result.data.books[0].cover_url, 'https://covers.openlibrary.org/b/id/42-M.jpg');
  assert.equal(result.data.books[0].suggested_category, 'Fantasy');
  assert.equal(result.data.books[0].saved_id, null);
  assert.equal((await call('GET', '/books')).data.length, 0);
  assert.equal((await call('GET', '/openlibrary/book/OL1W')).data.description, 'From the fixture.');
});

test('creates, reads, updates and deletes a book', async () => {
  const created = await call('POST', '/books', { title: 'My Notes', author: 'Me', category_id: 1 });
  assert.equal(created.status, 201);
  const { id } = created.data;
  assert.equal((await call('GET', `/books/${id}`)).data.category_name, 'Fiction');
  const updated = await call('PUT', `/books/${id}`, { title: 'New Title', reading_status: 'Completed', personal_notes: 'Good' });
  assert.equal(updated.data.title, 'New Title');
  assert.equal(updated.data.author, 'Me');
  assert.equal(updated.data.reading_status, 'Completed');
  assert.equal((await call('DELETE', `/books/${id}`)).status, 200);
  assert.equal((await call('GET', `/books/${id}`)).status, 404);
});

test('prevents duplicate Open Library books', async () => {
  const book = { title: 'Fixture Book', open_library_key: 'OL1W' };
  assert.equal((await call('POST', '/books', book)).status, 201);
  const again = await call('POST', '/books', book);
  assert.equal(again.status, 409);
  assert.ok(again.error.details.id);
  assert.ok((await call('GET', '/openlibrary/search?q=fixture')).data.books[0].saved_id);
});

test('adds and removes favorites without deleting the book', async () => {
  const created = await call('POST', '/books', { title: 'Favorite Fixture' });
  assert.equal(created.status, 201);
  const bookId = created.data.id;
  assert.equal((await call('POST', `/favorites/${bookId}`)).status, 201);
  assert.equal((await call('POST', `/favorites/${bookId}`)).status, 200);
  assert.equal((await call('GET', '/favorites')).data.length, 1);
  assert.equal((await call('DELETE', `/favorites/${bookId}`)).status, 200);
  assert.equal((await call('GET', '/favorites')).data.length, 0);
  assert.equal((await call('GET', `/books/${bookId}`)).status, 200);
});

test('filters by category, search and status', async () => {
  const { data } = await call('GET', '/categories/2/books');
  assert.deepEqual(data.books.map((book) => book.title), []);
  assert.equal((await call('GET', '/categories/2/books?search=zzz')).data.books.length, 0);
  assert.equal((await call('GET', '/books?status=Completed')).data.length, 0);
  assert.equal((await call('GET', '/books?search=%25')).data.length, 0);
});

test('dashboard statistics follow the database', async () => {
  const before = (await call('GET', '/dashboard/stats')).data;
  const { data } = await call('POST', '/books', { title: 'Counted' });
  await call('POST', `/favorites/${data.id}`);
  const after = (await call('GET', '/dashboard/stats')).data;
  assert.equal(after.total_books, before.total_books + 1);
  assert.equal(after.favorite_books, before.favorite_books + 1);
  assert.ok((await call('GET', '/dashboard/recent-activity')).data.length > 0);
});

test('counts consecutive reading days', async () => {
  await db.query("DELETE FROM activity_logs");
  await db.query(`INSERT INTO activity_logs (user_id, activity_type, description, created_at)
    SELECT $1, 'reading_logged', 'x', CURRENT_DATE - n + TIME '12:00' FROM unnest(ARRAY[1, 2, 4]) n`, [testUser.id]);
  assert.equal((await call('GET', '/dashboard/stats')).data.reading_streak, 2);
  assert.equal((await call('POST', '/dashboard/reading-log')).data.days, 3);
  assert.equal((await call('POST', '/dashboard/reading-log')).data.days, 3);
});

test('saves profile and settings', async () => {
  await call('PUT', '/users/profile', { full_name: 'Ana Reader', email: 'ana@example.com' });
  assert.equal((await call('GET', '/users/profile')).data.full_name, 'Ana Reader');
  await call('PUT', '/settings', { theme: 'dark', notifications_enabled: false });
  const settings = (await call('GET', '/settings')).data;
  assert.equal(settings.theme, 'dark');
  assert.equal(settings.notifications_enabled, false);
});

test('registers and logs in an account', async () => {
  const registered = await call('POST', '/auth/register', {
    full_name: 'New Reader',
    email: 'new@example.com',
    password: 'password123',
    confirm_password: 'password123',
  });
  assert.equal(registered.status, 201);
  assert.equal(registered.data.email, 'new@example.com');

  assert.equal((await call('POST', '/auth/login', {
    email: 'new@example.com',
    password: 'wrong-password',
  })).status, 401);

  const loggedIn = await call('POST', '/auth/login', {
    email: 'new@example.com',
    password: 'password123',
  });
  assert.equal(loggedIn.status, 200);
  assert.equal(loggedIn.data.full_name, 'New Reader');
});

test('rejects bad input and reports failures', async () => {
  assert.equal((await call('POST', '/books', { title: '  ' })).status, 400);
  assert.equal((await call('POST', '/books', { title: 'x', cover_url: 'javascript:alert(1)' })).status, 400);
  assert.equal((await call('POST', '/books', { title: 'x', category_id: 999 })).status, 400);
  assert.equal((await call('GET', '/books/abc')).status, 400);
  assert.equal((await call('PUT', '/books/99999', { title: 'x' })).status, 404);
  assert.equal((await call('PUT', '/settings', { theme: 'neon' })).status, 400);
  openLibraryDown = true;
  const failed = await call('GET', '/openlibrary/search?q=offline');
  assert.equal(failed.status, 502);
  assert.match(failed.error.message, /Could not reach Open Library/);
});
