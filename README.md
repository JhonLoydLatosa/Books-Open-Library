# cahier. Personal Library Management System

Discover books through Open Library and manage your own collection.

**Stack:** HTML5, CSS3, vanilla JavaScript, Node.js, Express, PostgreSQL (`pg`).
Small helper packages: `dotenv` (reads `.env`) and `cors`.

## Requirements

- Node.js 18.18 or newer
- PostgreSQL 13 or newer, running
- Internet connection (for book search and covers)

## Setup

```bash
cd CAHIER/backend
npm install
cp .env.example .env        # Windows Command Prompt: copy .env.example .env
```

Open `backend/.env` and set `DB_PASSWORD` (your PostgreSQL password) and
`OPEN_LIBRARY_CONTACT_EMAIL` (Open Library asks apps to identify themselves).

```bash
npm run db:setup            # creates cahier_db, the tables and the sample data
npm start
```

Open <http://localhost:3000> for the landing page. Login and signup pages are available
at `/login.html` and `/signup.html`. The existing library application is at
`/app.html`. The Express server serves both the API and frontend, so do not open HTML
files directly or use Live Server.

The seeded demo account is `reader@cahier.local` with password `password123`.

## Commands (run inside `backend/`)

| Command | What it does |
|---|---|
| `npm start` | Start the app |
| `npm run dev` | Start and restart on file changes |
| `npm run db:init` | Create the database and tables (keeps existing data) |
| `npm run db:seed` | Add the default profile, categories and sample books |
| `npm test` | Run API tests on a separate `cahier_db_test` database |

## Structure

```
CAHIER/
  frontend/   index.html, pages/ (page templates), css/, js/, assets/
  backend/    config/ controllers/ routes/ services/ middleware/ utils/ scripts/ tests/
  database/   schema.sql, seed.sql
```

## API

Success: `{ "success": true, "data": ... }`.
Failure: `{ "success": false, "error": { "message": "...", "details": {} } }`.

| Method | Route |
|---|---|
| GET, POST | `/api/books` (`?search=&status=&category=&sort=`) |
| GET, PUT, DELETE | `/api/books/:id` |
| GET | `/api/openlibrary/search?q=` (`type, sort, language, year_from, year_to, page`) |
| GET | `/api/openlibrary/book/:workId`, `/api/openlibrary/edition/:editionId` |
| GET | `/api/favorites` |
| POST, DELETE | `/api/favorites/:bookId` |
| GET | `/api/categories`, `/api/categories/:id/books` |
| GET | `/api/dashboard/stats`, `/api/dashboard/recent-activity` |
| POST | `/api/dashboard/reading-log` |
| GET, PUT | `/api/users/profile`, `/api/settings` |
| GET | `/api/health` |

## How some numbers are defined

- **Total Books:** every book in your library.
- **Saved Books:** books saved from Open Library (manual and sample entries are not counted).
- **Reading Streak:** consecutive days, up to today or yesterday, on which you pressed
  "I read today" or changed a book's reading status.

## Additions to the original specification

- `user_settings` has extra columns for sidebar color, library layout, compact spacing
  and notification preferences.
- `/api/dashboard/reading-log`, `/api/openlibrary/edition/:editionId` and `/api/health`.

## Limitations

- Password reset links are logged only in development. Configure a production email provider
  before sending reset emails in a deployed environment.
- Google Sign-In requires `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
- Duplicate prevention is enforced per user and Open Library identifier.

## Troubleshooting

| Message | Fix |
|---|---|
| `password authentication failed` | Check `DB_USER` and `DB_PASSWORD` in `.env` |
| `ECONNREFUSED ...:5432` | Start the PostgreSQL service |
| `EADDRINUSE` | Change `PORT` (and `FRONTEND_ORIGIN`) in `.env` |
| Could not reach Open Library | Check your internet connection, then retry |
