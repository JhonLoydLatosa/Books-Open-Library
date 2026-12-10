const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const env = require('../config/env');

async function createDatabaseIfMissing() {
  const client = new Client({ ...env.db, database: 'postgres' });
  await client.connect();
  try {
    const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [env.db.database]);
    if (rowCount) return console.log(`Database "${env.db.database}" already exists.`);
    // Identifiers cannot be query parameters, so the name is escaped instead.
    await client.query(`CREATE DATABASE ${client.escapeIdentifier(env.db.database)}`);
    console.log(`Created database "${env.db.database}".`);
  } finally {
    await client.end();
  }
}

async function applySchema() {
  const client = new Client(env.db);
  await client.connect();
  try {
    const sql = fs.readFileSync(path.join(__dirname, '..', '..', 'database', 'schema.sql'), 'utf8');
    await client.query(sql);
    console.log('Schema is up to date.');
  } finally {
    await client.end();
  }
}

createDatabaseIfMissing()
  .then(applySchema)
  .catch((error) => {
    console.error('Database initialization failed:', error.message);
    process.exitCode = 1;
  });
