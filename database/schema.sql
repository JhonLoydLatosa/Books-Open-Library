-- CAHIER database schema. Safe to run more than once.

CREATE TABLE IF NOT EXISTS users (
    id            SERIAL PRIMARY KEY,
    full_name     VARCHAR(100) NOT NULL,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT,
    google_sub    VARCHAR(255) UNIQUE,
    profile_image TEXT,
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub VARCHAR(255);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub ON users(google_sub) WHERE google_sub IS NOT NULL;

CREATE TABLE IF NOT EXISTS auth_sessions (
    id         TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    remember   BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMP NOT NULL,
    used_at    TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS search_history (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    query      VARCHAR(200) NOT NULL,
    filters    JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_search_history_user ON search_history(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS categories (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(80) NOT NULL UNIQUE,
    description TEXT,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS books (
    id               SERIAL PRIMARY KEY,
    user_id          INTEGER REFERENCES users(id) ON DELETE CASCADE,
    open_library_key VARCHAR(40),
    title            VARCHAR(300) NOT NULL CHECK (btrim(title) <> ''),
    author           VARCHAR(300),
    description      TEXT,
    isbn             VARCHAR(20),
    cover_url        TEXT,
    publication_year INTEGER CHECK (publication_year BETWEEN -3000 AND 2100),
    category_id      INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    reading_status   VARCHAR(20) NOT NULL DEFAULT 'Want to Read'
                     CHECK (reading_status IN ('Want to Read', 'Currently Reading', 'Completed')),
    personal_notes   TEXT,
    date_added       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE books ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
UPDATE books SET user_id = 1 WHERE user_id IS NULL;
ALTER TABLE books DROP CONSTRAINT IF EXISTS books_open_library_key_key;
CREATE UNIQUE INDEX IF NOT EXISTS idx_books_user_open_library_key ON books(user_id, open_library_key) WHERE open_library_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_books_user ON books(user_id);

CREATE TABLE IF NOT EXISTS favorites (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    book_id    INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, book_id)
);

CREATE TABLE IF NOT EXISTS user_settings (
    id                    SERIAL PRIMARY KEY,
    user_id               INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    theme                 VARCHAR(10) NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark', 'system')),
    accent                VARCHAR(12) NOT NULL DEFAULT 'blue' CHECK (accent IN ('blue', 'peach', 'light-blue')),
    library_view          VARCHAR(10) NOT NULL DEFAULT 'table' CHECK (library_view IN ('table', 'cards')),
    compact_mode          BOOLEAN NOT NULL DEFAULT FALSE,
    notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    notify_success        BOOLEAN NOT NULL DEFAULT TRUE,
    notify_badge          BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS activity_logs (
    id            SERIAL PRIMARY KEY,
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    book_id       INTEGER REFERENCES books(id) ON DELETE SET NULL,
    activity_type VARCHAR(40) NOT NULL,
    description   TEXT NOT NULL,
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_books_category   ON books (category_id);
CREATE INDEX IF NOT EXISTS idx_books_status     ON books (reading_status);
CREATE INDEX IF NOT EXISTS idx_books_date_added ON books (date_added DESC);
CREATE INDEX IF NOT EXISTS idx_favorites_book   ON favorites (book_id);
CREATE INDEX IF NOT EXISTS idx_activity_user    ON activity_logs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_book    ON activity_logs (book_id);
