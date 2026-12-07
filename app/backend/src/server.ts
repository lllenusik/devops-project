import express from "express";
import { pool } from "./db";

const app = express();
const PORT = 3000;
const allowedStatuses = ["planned", "playing", "completed"] as const;

interface RawgPlatform {
    platform: {
        id: number;
        name: string;
        slug: string;
    };
}

interface RawgGenre {
    id: number;
    name: string;
    slug: string;
}

interface RawgGame {
    id: number;
    name: string;
    background_image: string | null;
    released: string | null;
    platforms?: RawgPlatform[];
    genres?: RawgGenre[];
}

interface RawgSearchResponse {
    results: RawgGame[];
}

// Middleware om JSON-verzoeken te kunnen verwerken
app.use(express.json());

// Startpagina
app.get("/", (req, res) => {
    res.send("Game Tracker API is running!");
});

// Databaseverbinding testen
app.get("/db-test", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT current_database() AS database, current_user AS user"
        );

        res.json(result.rows[0]);
    } catch (error) {
        console.error("Database connection failed:", error);
        res.status(500).json({ error: "Database connection failed" });
    }
});

// Alle games ophalen
app.get("/games", async (req, res) => {
    try {
        const result = await pool.query(
    		`SELECT
        		games.*,
        		COALESCE(SUM(play_sessions.duration_minutes), 0) AS total_minutes
     		FROM games
     		LEFT JOIN play_sessions
        		ON games.id = play_sessions.game_id
     		GROUP BY games.id
     		ORDER BY games.id`
		);

        res.json(result.rows);
    } catch (error) {
        console.error("Failed to retrieve games:", error);
        res.status(500).json({ error: "Failed to retrieve games" });
    }
});

// Een nieuwe game toevoegen
app.post("/games", async (req, res) => {
    try {
        const { title, platform, genre, status, rawg_id, cover_url } = req.body;

        // Controleren of de titel geldig is
        if (typeof title !== "string" || title.trim() === "") {
            res.status(400).json({ error: "Title is required" });
            return;
        }

        if (title.length > 100) {
            res.status(400).json({
                error: "Title cannot be longer than 100 characters"
            });
            return;
        }

        // Controleren of de status geldig is
        const gameStatus: string = status ?? "planned";

        if (
            typeof gameStatus !== "string" ||
            !allowedStatuses.some(allowedStatus => allowedStatus === gameStatus)
        ) {
            res.status(400).json({
                error: "Invalid status. Allowed values: planned, playing, completed"
            });
            return;
        }

        let gameRawgId: number | null = rawg_id ?? null;
        let gameCoverUrl: string | null = cover_url ?? null;

        // Automatisch een cover zoeken als er nog geen is
        if (!gameRawgId || !gameCoverUrl) {
            const apiKey = process.env.RAWG_API_KEY;

            if (apiKey) {
                const parameters = new URLSearchParams({
                    key: apiKey,
                    search: title.trim(),
                    page_size: "1"
                });

                try {
                    const response = await fetch(
                        `https://api.rawg.io/api/games?${parameters}`
                    );

                    if (response.ok) {
                        const data =
                            await response.json() as RawgSearchResponse;

                        const matchingGame = data.results[0];

                        if (matchingGame) {
                            if (!gameRawgId) {
                                gameRawgId = matchingGame.id;
                            }

                            if (!gameCoverUrl) {
                                gameCoverUrl = matchingGame.background_image;
                            }
                        }
                    } else {
                        console.error(
                            "RAWG cover search returned status:",
                            response.status
                        );
                    }
                } catch (error) {
                    console.error("Automatic RAWG cover search failed:", error);
                }
            }
        }

        // Controleren of de game al in de collectie zit
        const existingGame = await pool.query(
            `SELECT id, title
            FROM games
            WHERE
                ($1::INTEGER IS NOT NULL AND rawg_id = $1)
                OR LOWER(title) = LOWER($2)
            LIMIT 1`,
            [
                gameRawgId,
                title.trim()
            ]
        );

        if (existingGame.rows.length > 0) {
            res.status(409).json({
                error: "This game is already in your collection",
                existingGame: existingGame.rows[0]
            });
            return;
        }

        // Game opslaan in PostgreSQL
        const result = await pool.query(
            `INSERT INTO games (title, platform, genre, status, rawg_id, cover_url)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [
                title.trim(),
                platform ?? null,
                genre ?? null,
                gameStatus,
                gameRawgId,
                gameCoverUrl
            ]
        );

        res.status(201).json(result.rows[0]);

    } catch (error) {
        console.error("Failed to add game:", error);
        res.status(500).json({ error: "Failed to add game" });
    }
});


// Een bestaande game aanpassen
app.put("/games/:id", async (req, res) => {
    try {
        const gameId = Number(req.params.id);
        const { title, platform, genre, status } = req.body;

        // Controleren of het ID geldig is
        if (!Number.isInteger(gameId) || gameId <= 0) {
            res.status(400).json({
                error: "Invalid game ID"
            });
            return;
        }

        // Controleren of de titel geldig is
        if (typeof title !== "string" || title.trim() === "") {
            res.status(400).json({
                error: "Title is required"
            });
            return;
        }

        if (title.length > 100) {
            res.status(400).json({
                error: "Title cannot be longer than 100 characters"
            });
            return;
        }

        // Controleren of de status geldig is
        if (
            typeof status !== "string" ||
            !allowedStatuses.some(allowedStatus => allowedStatus === status)
        ) {
            res.status(400).json({
                error: "Invalid status. Allowed values: planned, playing, completed"
            });
            return;
        }

        // Game aanpassen in PostgreSQL
        const result = await pool.query(
            `UPDATE games
             SET title = $1, platform = $2, genre = $3, status = $4
             WHERE id = $5
             RETURNING *`,
            [title.trim(), platform, genre, status, gameId]
        );

        // Controleren of de game bestaat
        if (result.rows.length === 0) {
            res.status(404).json({
                error: "Game not found"
            });
            return;
        }

        res.json(result.rows[0]);

    } catch (error) {
        console.error("Failed to update game:", error);
        res.status(500).json({
            error: "Failed to update game"
        });
    }
});


 // Een game verwijderen
app.delete("/games/:id", async (req, res) => {
    try {
        const gameId = Number(req.params.id);

        // Controleren of het ID geldig is
        if (!Number.isInteger(gameId) || gameId <= 0) {
            res.status(400).json({
                error: "Invalid game ID"
            });
            return;
        }

        // Game verwijderen uit PostgreSQL
        const result = await pool.query(
            `DELETE FROM games
             WHERE id = $1
             RETURNING *`,
            [gameId]
        );

        // Controleren of de game bestaat
        if (result.rows.length === 0) {
            res.status(404).json({
                error: "Game not found"
            });
            return;
        }

        // Verwijderde game teruggeven
        res.json({
            message: "Game successfully deleted",
            game: result.rows[0]
        });

    } catch (error) {
        console.error("Failed to delete game:", error);
        res.status(500).json({
            error: "Failed to delete game"
        });
    }
});


 // Een speelsessie starten
app.post("/games/:id/sessions/start", async (req, res) => {
    try {
        const gameId = Number(req.params.id);

        if (!Number.isInteger(gameId) || gameId <= 0) {
            res.status(400).json({
                error: "Invalid game ID"
            });
            return;
        }

        // Controleren of de game bestaat
        const gameResult = await pool.query(
            "SELECT id FROM games WHERE id = $1",
            [gameId]
        );

        if (gameResult.rows.length === 0) {
            res.status(404).json({
                error: "Game not found"
            });
            return;
        }

        // Actieve sessie opslaan met automatische starttijd
        const result = await pool.query(
            `INSERT INTO active_sessions (game_id)
             VALUES ($1)
             RETURNING *`,
            [gameId]
        );

        res.status(201).json({
            message: "Session started successfully",
            session: result.rows[0]
        });

    } catch (error) {
        // PostgreSQL error 23505 = duplicate unique value
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "23505"
        ) {
            res.status(409).json({
                error: "Another session is already active"
            });
            return;
        }

        console.error("Failed to start session:", error);
        res.status(500).json({
            error: "Failed to start session"
        });
    }
});


 // Een speelsessie stoppen
app.post("/games/:id/sessions/stop", async (req, res) => {
    const client = await pool.connect();

    try {
        const gameId = Number(req.params.id);

        if (!Number.isInteger(gameId) || gameId <= 0) {
            res.status(400).json({
                error: "Invalid game ID"
            });
            return;
        }

        await client.query("BEGIN");

        // Actieve sessie ophalen en vergrendelen
        const activeResult = await client.query(
            `SELECT *
             FROM active_sessions
             WHERE game_id = $1
             FOR UPDATE`,
            [gameId]
        );

        if (activeResult.rows.length === 0) {
            await client.query("ROLLBACK");

            res.status(404).json({
                error: "No active session found for this game"
            });
            return;
        }

        // Afgeronde sessie opslaan met automatisch berekende speeltijd
        const result = await client.query(
            `INSERT INTO play_sessions (
                game_id,
                duration_minutes,
                notes,
                played_on,
                started_at,
                ended_at
            )
            SELECT
                game_id,
                GREATEST(
                    1,
                    CEIL(EXTRACT(EPOCH FROM (
                        CURRENT_TIMESTAMP - started_at
                    )) / 60)::INTEGER
                ),
                NULL,
                (started_at AT TIME ZONE 'Europe/Brussels')::DATE,
                started_at,
                CURRENT_TIMESTAMP
            FROM active_sessions
            WHERE game_id = $1
            RETURNING *`,
            [gameId]
        );

        // Actieve sessie verwijderen
        await client.query(
            "DELETE FROM active_sessions WHERE game_id = $1",
            [gameId]
        );

        await client.query("COMMIT");

        res.json({
            message: "Session stopped successfully",
            session: result.rows[0]
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("Failed to stop session:", error);
        res.status(500).json({
            error: "Failed to stop session"
        });

    } finally {
        client.release();
    }
});


 // De momenteel actieve speelsessie ophalen
app.get("/sessions/active", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                active_sessions.*,
                games.title AS game_title
             FROM active_sessions
             INNER JOIN games
                ON active_sessions.game_id = games.id
             LIMIT 1`
        );

        if (result.rows.length === 0) {
            res.json(null);
            return;
        }

        res.json(result.rows[0]);

    } catch (error) {
        console.error("Failed to retrieve active session:", error);
        res.status(500).json({
            error: "Failed to retrieve active session"
        });
    }
});


// Alle speelsessies van een game ophalen
app.get("/games/:id/sessions", async (req, res) => {
    try {
        const gameId = Number(req.params.id);

        // Controleren of het ID geldig is
        if (!Number.isInteger(gameId) || gameId <= 0) {
            res.status(400).json({
                error: "Invalid game ID"
            });
            return;
        }

        // Speelsessies ophalen uit PostgreSQL
        const result = await pool.query(
            `SELECT *
             FROM play_sessions
             WHERE game_id = $1
             ORDER BY played_on DESC, id DESC`,
            [gameId]
        );

        res.json(result.rows);

    } catch (error) {
        console.error("Failed to retrieve play sessions:", error);
        res.status(500).json({
            error: "Failed to retrieve play sessions"
        });
    }
});

// Een nieuwe speelsessie registreren
app.post("/games/:id/sessions", async (req, res) => {
    try {
        const gameId = Number(req.params.id);
		const { duration_minutes, notes, played_on } = req.body;
        // Controleren of het game-ID geldig is
        if (!Number.isInteger(gameId) || gameId <= 0) {
            res.status(400).json({
                error: "Invalid game ID"
            });
            return;
        }

        // Controleren of de speelduur geldig is
        if (
            !Number.isInteger(duration_minutes) ||
            duration_minutes <= 0
        ) {
            res.status(400).json({
                error: "Duration must be a positive integer"
            });
            return;
        }

        // Controleren of de speeldatum geldig is
		if (played_on !== undefined) {
    		const datePattern = /^\d{4}-\d{2}-\d{2}$/;

   			if (
        		typeof played_on !== "string" ||
        		!datePattern.test(played_on) ||
        		Number.isNaN(Date.parse(played_on)) ||
        		new Date(played_on).toISOString().slice(0, 10) !== played_on
    		) {
        		res.status(400).json({
            		error: "Invalid date. Use YYYY-MM-DD"
        		});
        		return;
    		}
		}

        // Controleren of de game bestaat
        const gameResult = await pool.query(
            "SELECT id FROM games WHERE id = $1",
            [gameId]
        );

        if (gameResult.rows.length === 0) {
            res.status(404).json({
                error: "Game not found"
            });
            return;
        }

        // Speelsessie opslaan in PostgreSQL
        const result = await pool.query(
    		`INSERT INTO play_sessions (game_id, duration_minutes, notes, played_on)
     		VALUES ($1, $2, $3, COALESCE($4, CURRENT_DATE))
    		RETURNING *`,
    		[gameId, duration_minutes, notes ?? null, played_on ?? null]
		);

        res.status(201).json(result.rows[0]);

    } catch (error) {
        console.error("Failed to add play session:", error);
        res.status(500).json({
            error: "Failed to add play session"
        });
    }
});

// Een speelsessie verwijderen
app.delete("/games/:gameId/sessions/:sessionId", async (req, res) => {
    try {
        const gameId = Number(req.params.gameId);
        const sessionId = Number(req.params.sessionId);

        if (
            !Number.isInteger(gameId) || gameId <= 0 ||
            !Number.isInteger(sessionId) || sessionId <= 0
        ) {
            res.status(400).json({ error: "Invalid ID" });
            return;
        }

        const result = await pool.query(
            `DELETE FROM play_sessions
             WHERE id = $1 AND game_id = $2
             RETURNING *`,
            [sessionId, gameId]
        );

        if (result.rows.length === 0) {
            res.status(404).json({ error: "Session not found" });
            return;
        }

        res.json({
            message: "Session successfully deleted",
            session: result.rows[0]
        });

    } catch (error) {
        console.error("Failed to delete session:", error);
        res.status(500).json({ error: "Failed to delete session" });
    }
});

// Games zoeken via de RAWG API
app.get("/rawg/search", async (req, res) => {
    try {
        const search = req.query.search;

        // Controleren of een zoekterm werd opgegeven
        if (typeof search !== "string" || search.trim() === "") {
            res.status(400).json({
                error: "A search term is required"
            });
            return;
        }

        // API-key ophalen uit de omgevingsvariabelen
        const apiKey = process.env.RAWG_API_KEY;

        if (!apiKey) {
            res.status(500).json({
                error: "RAWG API key is not configured"
            });
            return;
        }

        // Zoekopdracht voorbereiden
        const parameters = new URLSearchParams({
            key: apiKey,
            search: search.trim(),
            page_size: "12"
        });

        const response = await fetch(
            `https://api.rawg.io/api/games?${parameters}`
        );

        // Controleren of RAWG de aanvraag accepteerde
        if (!response.ok) {
            console.error("RAWG API returned status:", response.status);

            res.status(502).json({
                error: "Could not retrieve games from RAWG"
            });
            return;
        }

        const data = await response.json() as RawgSearchResponse;

        // Alleen de gegevens terugsturen die onze frontend nodig heeft
        // De gegevens terugsturen die onze frontend nodig heeft
        res.json(data.results.map(game => ({
            id: game.id,
            name: game.name,
            background_image: game.background_image,
            released: game.released,

            platform: game.platforms
                ?.map(item => item.platform.name)
                .filter(Boolean)
                .join(", ") || null,

            genre: game.genres
                ?.map(item => item.name)
                .filter(Boolean)
                .join(", ") || null
        })));

    } catch (error) {
        console.error("RAWG search failed:", error);

        res.status(500).json({
            error: "An error occurred while searching for games"
        });
    }
});

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
