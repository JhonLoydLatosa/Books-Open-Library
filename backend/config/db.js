const { Pool } = require('pg');
const env = require('./env');

// Use the same time zone in PostgreSQL as in Node so dates and streaks line up.
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

const pool = new Pool({ ...env.db, options: `-c timezone=${timeZone}` });

pool.on('error', (error) => console.error('PostgreSQL pool error:', error.message));

/** Run several statements in one transaction. */
async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { pool, query: (text, params) => pool.query(text, params), transaction };
