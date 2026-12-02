import express from "express";
import { pool } from "./db";

const app = express();
const PORT = 3000;
const allowedStatuses = ["planned", "playing", "completed"] as const;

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
        const { title, platform, genre, status } = req.body;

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
		const gameStatus: string = status ?? "planned";
        
		if (typeof gameStatus !== "string" || !allowedStatuses.some(allowedStatus => allowedStatus === gameStatus)) {
            res.status(400).json({
                error: "Invalid status. Allowed values: planned, playing, completed"
            });
            return;
        }

        // Game opslaan in PostgreSQL
        const result = await pool.query(
            `INSERT INTO games (title, platform, genre, status)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [title.trim(), platform, genre, gameStatus]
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

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
