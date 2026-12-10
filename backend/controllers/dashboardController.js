const db = require('../config/db');
const CURRENT_USER_ID = require('../config/currentUser');
const { ok } = require('../utils/http');
const { logActivity } = require('../utils/bookQueries');
const READING_TYPES = ['reading_logged', 'status_changed'];

async function readingStreak() {
  const { rows } = await db.query(
    `WITH days AS (
       SELECT DISTINCT created_at::date AS day FROM activity_logs
       WHERE user_id = $1 AND activity_type = ANY($2)
     ), grouped AS (
       SELECT day, day + (ROW_NUMBER() OVER (ORDER BY day DESC))::int AS run FROM days
     )
     SELECT COUNT(*)::int AS length, MAX(day) >= CURRENT_DATE AS read_today
     FROM grouped GROUP BY run
     HAVING MAX(day) >= CURRENT_DATE - 1
     ORDER BY MAX(day) DESC LIMIT 1`,
    [CURRENT_USER_ID, READING_TYPES]
  );
  return { days: rows[0]?.length ?? 0, readToday: rows[0]?.read_today ?? false };
}

exports.stats = async (req, res) => {
  const [counts, streak] = await Promise.all([
    db.query(
      `SELECT COUNT(*)::int AS total_books,
              COUNT(open_library_key)::int AS saved_books,
              (SELECT COUNT(*)::int FROM favorites WHERE user_id = $1) AS favorite_books,
              COUNT(*) FILTER (WHERE reading_status = 'Want to Read')::int AS want_to_read,
              COUNT(*) FILTER (WHERE reading_status = 'Currently Reading')::int AS currently_reading,
              COUNT(*) FILTER (WHERE reading_status = 'Completed')::int AS completed
       FROM books`,
      [CURRENT_USER_ID]
    ),
    readingStreak(),
  ]);
  ok(res, { ...counts.rows[0], reading_streak: streak.days, read_today: streak.readToday });
};

exports.recentActivity = async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 8, 1), 50);
  const { rows } = await db.query(
    `SELECT id, book_id, activity_type, description, created_at FROM activity_logs
     WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT $2`,
    [CURRENT_USER_ID, limit]
  );
  ok(res, rows);
};

exports.logReading = async (req, res) => {
  if (!(await readingStreak()).readToday) await logActivity(db, null, 'reading_logged', 'Logged a day of reading');
  ok(res, await readingStreak(), 'Reading logged for today.');
};
