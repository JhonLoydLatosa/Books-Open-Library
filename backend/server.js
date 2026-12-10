const app = require('./app');
const env = require('./config/env');
const db = require('./config/db');

app.listen(env.port, env.host, async (error) => {
  if (error) {
    console.error(`Could not start the server: ${error.message}`);
    process.exit(1);
  }
  console.log(`CAHIER is running at http://localhost:${env.port}`);
  try {
    await db.query('SELECT 1');
    console.log(`Connected to PostgreSQL database "${env.db.database}".`);
  } catch (dbError) {
    console.error(`PostgreSQL connection failed: ${dbError.message}`);
  }
});
