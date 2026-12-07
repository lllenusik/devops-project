-- Add timestamps to play_sessions for automatic tracking
ALTER TABLE play_sessions
ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS ended_at TIMESTAMPTZ;

-- Store currently active gaming sessions
CREATE TABLE IF NOT EXISTS active_sessions (
    id SERIAL PRIMARY KEY,
    game_id INTEGER NOT NULL UNIQUE
        REFERENCES games(id) ON DELETE CASCADE,
    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Allow only one active session across the application
CREATE UNIQUE INDEX IF NOT EXISTS one_active_session
ON active_sessions ((true));