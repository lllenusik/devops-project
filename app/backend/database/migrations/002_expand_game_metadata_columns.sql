
-- Platformen en genres kunnen meerdere waarden bevatten.
-- Daarom gebruiken we TEXT in plaats van VARCHAR(50).

ALTER TABLE games
    ALTER COLUMN platform TYPE TEXT,
    ALTER COLUMN genre TYPE TEXT;
