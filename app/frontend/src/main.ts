
import "./style.css";

const app = document.querySelector<HTMLDivElement>("#app");

if (!app) {
    throw new Error("App element not found");
}

app.innerHTML = `
    <div class="layout">
        <aside class="sidebar">
            <h2>Game Tracker</h2>
            <nav>
                <a href="#dashboard" class="active" data-page="dashboard">Dashboard</a>
                <a href="#games" data-page="games">My Games</a>
                <a href="#sessions" data-page="sessions">Play Sessions</a>
            </nav>
        </aside>

        <main class="content">
            <section id="dashboard-page" class="page active">
                <header>
                    <h1>Dashboard</h1>
                    <p>Welcome back to your Game Tracker!</p>
                </header>

                <section class="statistics">
                    <article class="stat-card">
                        <p>Total Games</p>
                        <h2 id="total-games">0</h2>
                    </article>
                    <article class="stat-card">
                        <p>Total Playtime</p>
                        <h2 id="total-playtime">0h</h2>
                    </article>
                    <article class="stat-card">
                        <p>Currently Playing</p>
                        <h2 id="currently-playing">0</h2>
                    </article>
                </section>

                <section class="games-section">
                    <h2>My Games</h2>
                    <div id="games-list">
                        <p>Loading games...</p>
                    </div>
                </section>
            </section>

            <section id="games-page" class="page">
                <header>
                    <h1>My Games</h1>
                    <p>Manage your game collection.</p>
                </header>

                <div class="games-section">
                    <h2>Add a New Game</h2>
                    <form id="add-game-form">
                        <label for="game-title">Game Title</label>
                        <input type="text" id="game-title"
                            placeholder="e.g. The Witcher 3"
                            maxlength="100" required />

                        <label for="game-platform">Platform</label>
                        <input type="text" id="game-platform"
                            placeholder="e.g. PC, PlayStation, Xbox"
                            maxlength="50" />

                        <label for="game-genre">Genre</label>
                        <input type="text" id="game-genre"
                            placeholder="e.g. RPG, Simulation, Action"
                            maxlength="50" />

                        <label for="game-status">Status</label>
                        <select id="game-status">
                            <option value="planned">Planned</option>
                            <option value="playing">Playing</option>
                            <option value="completed">Completed</option>
                        </select>

                        <button type="submit">Add Game</button>
                    </form>
                </div>

                <div class="games-section">
                    <h2>All Games</h2>
                    <div id="all-games-list"></div>
                </div>
            </section>

            <section id="sessions-page" class="page">
                <header>
                    <h1>Play Sessions</h1>
                    <p>Track your gaming sessions.</p>
                </header>

                <div class="games-section">
                    <h2>Add a Play Session</h2>
                    <form id="add-session-form">
                        <label for="session-game">Game</label>
                        <select id="session-game" required>
                            <option value="">Select a game</option>
                        </select>

                        <label for="session-date">Date</label>
                        <input type="date" id="session-date" required />

                        <label for="session-duration">Duration (minutes)</label>
                        <input type="number" id="session-duration"
                            min="1" required />

                        <label for="session-notes">Notes (optional)</label>
                        <textarea id="session-notes"></textarea>

                        <button type="submit">Add Session</button>
                    </form>
                </div>

                <div class="games-section">
                    <h2>Your Play Sessions</h2>
                    <div id="sessions-list"></div>
                </div>
            </section>
          </main>

        <div id="confirm-modal" class="modal hidden">
            <div class="modal-content">
                <h2>Confirm deletion</h2>
                <p id="confirm-message"></p>

                <div class="modal-actions">
                    <button type="button" id="cancel-delete">Cancel</button>
                    <button type="button" id="confirm-delete">Delete</button>
                </div>
            </div>
        </div>

        <div id="notification" class="notification"></div>
    </div>
`;

interface Game {
    id: number;
    title: string;
    platform: string | null;
    genre: string | null;
    status: string;
    total_minutes: string;
}

interface PlaySession {
    id: number;
    game_id: number;
    played_on: string;
    duration_minutes: number;
    notes: string;
    created_at: string;
}

// Confirmation modal
const confirmModal = document.querySelector<HTMLDivElement>("#confirm-modal");
const confirmMessage = document.querySelector<HTMLParagraphElement>("#confirm-message");
const cancelDeleteButton = document.querySelector<HTMLButtonElement>("#cancel-delete");
const confirmDeleteButton = document.querySelector<HTMLButtonElement>("#confirm-delete");

let pendingDelete: (() => Promise<void>) | null = null;

function openConfirmModal(message: string, action: () => Promise<void>): void {
    if (!confirmModal || !confirmMessage) return;

    confirmMessage.textContent = message;
    pendingDelete = action;
    confirmModal.classList.remove("hidden");
}

function closeConfirmModal(): void {
    confirmModal?.classList.add("hidden");
    pendingDelete = null;
}

cancelDeleteButton?.addEventListener("click", closeConfirmModal);

confirmDeleteButton?.addEventListener("click", async () => {
    if (!pendingDelete) return;

    const action = pendingDelete;
    closeConfirmModal();
    await action();
});

// Notifications
const notification = document.querySelector<HTMLDivElement>("#notification");
let notificationTimeout: ReturnType<typeof setTimeout> | undefined;

function showNotification(message: string, isError = false): void {
    if (!notification) return;

    notification.textContent = message;
    notification.className = isError
        ? "notification show error"
        : "notification show";

    if (notificationTimeout) clearTimeout(notificationTimeout);

    notificationTimeout = setTimeout(() => {
        notification.className = "notification";
    }, 3000);
}

async function loadGames(): Promise<void> {
    const gamesList = document.querySelector<HTMLDivElement>("#games-list");
    const allGamesList = document.querySelector<HTMLDivElement>("#all-games-list");

    if (!gamesList) return;

    try {
        const response = await fetch("/api/games");

        if (!response.ok) {
            throw new Error("Could not load games");
        }

        const games: Game[] = await response.json();

        const sessionGameSelect =
            document.querySelector<HTMLSelectElement>("#session-game");

        if (sessionGameSelect) {
            sessionGameSelect.innerHTML = `
                <option value="">Select a game</option>
                ${games.map(game => `
                    <option value="${game.id}">${game.title}</option>
                `).join("")}
            `;
        }

        const totalMinutes = games.reduce(
            (total, game) => total + Number(game.total_minutes), 0
        );

        document.querySelector("#total-games")!.textContent =
            String(games.length);

        document.querySelector("#total-playtime")!.textContent =
            `${Math.floor(totalMinutes / 60)}h`;

        document.querySelector("#currently-playing")!.textContent =
            String(games.filter(game => game.status === "playing").length);

        gamesList.innerHTML = games.map(game => `
            <div class="game-item">
                <div>
                    <h3>${game.title}</h3>
                    <p>${game.platform ?? "Unknown platform"} · ${game.status}</p>
                </div>
                <span>${Math.floor(Number(game.total_minutes) / 60)}h ${Number(game.total_minutes) % 60}m</span>
            </div>
        `).join("");

        if (allGamesList) {
            allGamesList.innerHTML = games.map(game => `
                <div class="game-item">
                    <div>
                        <h3>${game.title}</h3>
                        <p>${game.platform ?? "Unknown platform"} · ${game.genre ?? "Unknown genre"}</p>
                        <p>Status: ${game.status}</p>
                    </div>
                    <span>${Math.floor(Number(game.total_minutes) / 60)}h ${Number(game.total_minutes) % 60}m</span>
                    <button type="button" class="delete-game"
                        data-id="${game.id}">Delete</button>
                </div>
            `).join("");
        }

    } catch (error) {
        console.error("Error loading games:", error);
        gamesList.innerHTML = "<p>Could not load games.</p>";
    }
}

async function loadSessions(): Promise<void> {
    const sessionsList =
        document.querySelector<HTMLDivElement>("#sessions-list");

    if (!sessionsList) return;

    try {
        const gamesResponse = await fetch("/api/games");

        if (!gamesResponse.ok) {
            throw new Error("Could not load games");
        }

        const games: Game[] = await gamesResponse.json();

        let allSessions: (PlaySession & { gameTitle: string })[] = [];

        for (const game of games) {
            const response = await fetch(`/api/games/${game.id}/sessions`);

            if (!response.ok) {
                throw new Error("Could not load play sessions");
            }

            const sessions: PlaySession[] = await response.json();

            allSessions = allSessions.concat(
                sessions.map(session => ({
                    ...session,
                    gameTitle: game.title
                }))
            );
        }

        allSessions.sort(
            (a, b) => new Date(b.played_on).getTime() -
                      new Date(a.played_on).getTime()
        );

        sessionsList.innerHTML = allSessions.map(session => `
            <div class="game-item">
                <div>
                    <h3>${session.gameTitle}</h3>
                    <p>${new Date(session.played_on).toLocaleDateString("nl-BE")}</p>
                    <p>${session.notes || "No notes"}</p>
                </div>
                <span>${session.duration_minutes} min</span>
                <button type="button" class="delete-session"
                    data-game-id="${session.game_id}"
                    data-session-id="${session.id}">Delete</button>
            </div>
        `).join("");

        if (allSessions.length === 0) {
            sessionsList.innerHTML = "<p>No play sessions registered yet.</p>";
        }

    } catch (error) {
        console.error("Error loading sessions:", error);
        sessionsList.innerHTML = "<p>Could not load play sessions.</p>";
    }
}

async function refreshData(): Promise<void> {
    await loadGames();
    await loadSessions();
}

loadGames();
loadSessions();

// Navigatie
const navigationLinks = document.querySelectorAll<HTMLAnchorElement>("[data-page]");
const pages = document.querySelectorAll<HTMLElement>(".page");

navigationLinks.forEach(link => {
    link.addEventListener("click", () => {
        const selectedPage = link.dataset.page;

        navigationLinks.forEach(item => item.classList.remove("active"));
        pages.forEach(page => page.classList.remove("active"));

        link.classList.add("active");
        document.querySelector(`#${selectedPage}-page`)?.classList.add("active");
    });
});

// Game toevoegen
const addGameForm = document.querySelector<HTMLFormElement>("#add-game-form");

addGameForm?.addEventListener("submit", async event => {
    event.preventDefault();

    const titleInput = document.querySelector<HTMLInputElement>("#game-title");
    const platformInput = document.querySelector<HTMLInputElement>("#game-platform");
    const genreInput = document.querySelector<HTMLInputElement>("#game-genre");
    const statusInput = document.querySelector<HTMLSelectElement>("#game-status");

    if (!titleInput || !platformInput || !genreInput || !statusInput) return;

    const newGame = {
        title: titleInput.value.trim(),
        platform: platformInput.value.trim(),
        genre: genreInput.value.trim(),
        status: statusInput.value
    };

    try {
        const response = await fetch("/api/games", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(newGame)
        });

        if (!response.ok) throw new Error("Could not add game");

        addGameForm.reset();
        await refreshData();
        showNotification("Game successfully added!");

    } catch (error) {
        console.error("Error adding game:", error);
        showNotification("Could not add game.", true);
    }
});

// Game verwijderen
document.querySelector("#all-games-list")?.addEventListener("click", event => {
    const target = event.target;

    if (!(target instanceof HTMLButtonElement) ||
        !target.classList.contains("delete-game")) return;

    const gameId = target.dataset.id;
    if (!gameId) return;

    openConfirmModal(
        "Are you sure you want to delete this game and all its play sessions?",
        async () => {
            try {
                const response = await fetch(`/api/games/${gameId}`, {
                    method: "DELETE"
                });

                if (!response.ok) throw new Error("Could not delete game");

                await refreshData();
                showNotification("Game successfully deleted!");

            } catch (error) {
                console.error("Error deleting game:", error);
                showNotification("Could not delete game.", true);
            }
        }
    );
});

// Speelsessie toevoegen
const addSessionForm =
    document.querySelector<HTMLFormElement>("#add-session-form");

addSessionForm?.addEventListener("submit", async event => {
    event.preventDefault();

    const gameInput = document.querySelector<HTMLSelectElement>("#session-game");
    const dateInput = document.querySelector<HTMLInputElement>("#session-date");
    const durationInput = document.querySelector<HTMLInputElement>("#session-duration");
    const notesInput = document.querySelector<HTMLTextAreaElement>("#session-notes");

    if (!gameInput || !dateInput || !durationInput || !notesInput) return;

    const gameId = gameInput.value;

    const newSession = {
        played_on: dateInput.value,
        duration_minutes: Number(durationInput.value),
        notes: notesInput.value.trim()
    };

    try {
        const response = await fetch(`/api/games/${gameId}/sessions`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(newSession)
        });

        if (!response.ok) throw new Error("Could not add play session");

        addSessionForm.reset();
        await refreshData();
        alert("Play session successfully added!");

    } catch (error) {
        console.error("Error adding play session:", error);
        alert("Could not add play session.");
    }
});

// Speelsessie verwijderen
document.querySelector("#sessions-list")?.addEventListener("click", async event => {
    const target = event.target;

    if (!(target instanceof HTMLButtonElement) ||
        !target.classList.contains("delete-session")) return;

    const gameId = target.dataset.gameId;
    const sessionId = target.dataset.sessionId;

    if (!gameId || !sessionId ||
        !confirm("Are you sure you want to delete this play session?")) {
        return;
    }

    try {
        const response = await fetch(
            `/api/games/${gameId}/sessions/${sessionId}`,
            { method: "DELETE" }
        );

        if (!response.ok) throw new Error("Could not delete play session");

        await refreshData();
        alert("Play session successfully deleted!");

    } catch (error) {
        console.error("Error deleting play session:", error);
        alert("Could not delete play session.");
    }
});
