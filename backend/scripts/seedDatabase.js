const fs = require('fs');
const path = require('path');
const { pool, transaction } = require('../config/db');
const sql = fs.readFileSync(path.join(__dirname, '..', '..', 'database', 'seed.sql'), 'utf8');

transaction(async (client) => {
  await client.query(sql);
})
  .then(() => console.log('Seed data is in place.'))
  .catch((error) => {
    console.error('Seeding failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
