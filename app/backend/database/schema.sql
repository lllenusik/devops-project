-- Game Tracker database schema

CREATE TABLE IF NOT EXISTS games (
    id SERIAL PRIMARY KEY,
    title VARCHAR(100) NOT NULL,
    platform TEXT,
    genre TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'planned'
        CHECK (status IN ('planned', 'playing', 'completed')),
    rawg_id INTEGER UNIQUE,
    cover_url TEXT
);

CREATE TABLE IF NOT EXISTS play_sessions (
    id SERIAL PRIMARY KEY,
    game_id INTEGER NOT NULL
        REFERENCES games(id) ON DELETE CASCADE,
    duration_minutes INTEGER NOT NULL
        CHECK (duration_minutes > 0),
    notes TEXT,
    played_on DATE NOT NULL DEFAULT CURRENT_DATE,
    started_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS active_sessions (
    id SERIAL PRIMARY KEY,
    game_id INTEGER NOT NULL UNIQUE
        REFERENCES games(id) ON DELETE CASCADE,
    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS one_active_session
ON active_sessions ((TRUE));
