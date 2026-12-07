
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
    <h2>Search Games</h2>

    <form id="rawg-search-form">
        <label for="rawg-search">Game Title</label>
        <input
            type="text"
            id="rawg-search"
            placeholder="Search for a game..."
            maxlength="100"
            required
        />

        <button type="submit">Search RAWG</button>
    </form>

    <div id="rawg-results"></div>
</div>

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
        <h2>Automatic Session Tracking</h2>

        <label for="session-game">Choose a game</label>
        <select id="session-game" required>
            <option value="">Select a game</option>
        </select>

        <div id="active-session">
            <p>No active session.</p>
        </div>

        <button type="button" id="start-session-button">
            Start Session
        </button>

        <button type="button" id="stop-session-button" disabled>
            Stop Session
        </button>
    </div>

    <div class="games-section">
        <h2>Add a Session Manually</h2>

        <form id="add-session-form">
            <label for="manual-session-game">Choose a game</label>
            <select id="manual-session-game" required>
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
    rawg_id: number | null;
    cover_url: string | null;
    total_minutes: string;
}

interface RawgGame {
    id: number;
    name: string;
    background_image: string | null;
    released: string | null;
    platform: string | null;
    genre: string | null;
}

interface PlaySession {
    id: number;
    game_id: number;
    played_on: string;
    duration_minutes: number;
    notes: string;
    created_at: string;
}

interface ActiveSession {
    id: number;
    game_id: number;
    started_at: string;
    game_title: string;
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

// HTML-tekens veilig weergeven
function escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, character => {
        const entities: Record<string, string> = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character] ?? character;
    });
}

// Alleen betrouwbare RAWG-coverlinks gebruiken
function getSafeCoverUrl(url: string | null): string | null {
    if (!url) return null;

    try {
        const parsedUrl = new URL(url);

        if (
            parsedUrl.protocol === "https:" &&
            parsedUrl.hostname === "media.rawg.io"
        ) {
            return parsedUrl.href;
        }
    } catch {
        return null;
    }

    return null;
}

// Actieve speelsessie en timer
let activeSession: ActiveSession | null = null;
let sessionTimer: ReturnType<typeof setInterval> | undefined;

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

const manualSessionGameSelect =
    document.querySelector<HTMLSelectElement>("#manual-session-game");

const gameOptions = `
    <option value="">Select a game</option>
    ${games.map(game => `
        <option value="${game.id}">${escapeHtml(game.title)}</option>
    `).join("")}
`;

if (sessionGameSelect) {
    sessionGameSelect.innerHTML = gameOptions;
}

if (manualSessionGameSelect) {
    manualSessionGameSelect.innerHTML = gameOptions;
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

        // Dashboard: My Games
        gamesList.innerHTML = games.map(game => {
            const coverUrl = getSafeCoverUrl(game.cover_url);

            return `
                <div class="game-item">
                    <img
    class="library-game-cover"
    src="${coverUrl ? escapeHtml(coverUrl) : "/placeholder-game.svg"}"
    alt="Cover of ${escapeHtml(game.title)}"
    loading="lazy"
/>

                    <div>
                        <h3>${escapeHtml(game.title)}</h3>
                        <p>${escapeHtml(game.platform ?? "Unknown platform")} · ${escapeHtml(game.status)}</p>
                    </div>

                    <span>${Math.floor(Number(game.total_minutes) / 60)}h ${Number(game.total_minutes) % 60}m</span>
                </div>
            `;
        }).join("");

        // My Games: volledige collectie
        if (allGamesList) {
            allGamesList.innerHTML = games.map(game => {
                const coverUrl = getSafeCoverUrl(game.cover_url);

                return `
                    <div class="game-item">
                        <img
    class="library-game-cover"
    src="${coverUrl ? escapeHtml(coverUrl) : "/placeholder-game.svg"}"
    alt="Cover of ${escapeHtml(game.title)}"
    loading="lazy"
/>

                        <div>
                            <h3>${escapeHtml(game.title)}</h3>
                            <p>${escapeHtml(game.platform ?? "Unknown platform")} · ${escapeHtml(game.genre ?? "Unknown genre")}</p>
                            <p>Status: ${escapeHtml(game.status)}</p>
                        </div>

                        <span>${Math.floor(Number(game.total_minutes) / 60)}h ${Number(game.total_minutes) % 60}m</span>

                        <button type="button" class="delete-game"
                            data-id="${game.id}">Delete</button>
                    </div>
                `;
            }).join("");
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

// Verstreken speeltijd weergeven
function updateSessionTimer(): void {
    const activeSessionContainer =
        document.querySelector<HTMLDivElement>("#active-session");

    if (!activeSessionContainer || !activeSession) return;

    const startTime = new Date(activeSession.started_at).getTime();
    const elapsedSeconds = Math.max(
        0,
        Math.floor((Date.now() - startTime) / 1000)
    );

    const hours = Math.floor(elapsedSeconds / 3600);
    const minutes = Math.floor((elapsedSeconds % 3600) / 60);
    const seconds = elapsedSeconds % 60;

    const formattedTime = [
        hours,
        minutes,
        seconds
    ].map(value => String(value).padStart(2, "0")).join(":");

    activeSessionContainer.innerHTML = `
        <h3>${escapeHtml(activeSession.game_title)}</h3>
        <p>Session in progress</p>
        <h2>${formattedTime}</h2>
    `;
}

// Actieve speelsessie ophalen vanuit de backend
async function loadActiveSession(): Promise<void> {
    const activeSessionContainer =
        document.querySelector<HTMLDivElement>("#active-session");

    const startButton =
        document.querySelector<HTMLButtonElement>("#start-session-button");

    const stopButton =
        document.querySelector<HTMLButtonElement>("#stop-session-button");

    if (!activeSessionContainer || !startButton || !stopButton) return;

    try {
        const response = await fetch("/api/sessions/active");

        if (!response.ok) {
            throw new Error("Could not load active session");
        }

        activeSession = await response.json();

        if (sessionTimer) {
            clearInterval(sessionTimer);
            sessionTimer = undefined;
        }

        if (activeSession) {
            startButton.disabled = true;
            stopButton.disabled = false;

            updateSessionTimer();

            sessionTimer = setInterval(updateSessionTimer, 1000);
        } else {
            activeSessionContainer.innerHTML = "<p>No active session.</p>";

            startButton.disabled = false;
            stopButton.disabled = true;
        }

    } catch (error) {
        console.error("Error loading active session:", error);
        showNotification("Could not load active session.", true);
    }
}

async function refreshData(): Promise<void> {
    await loadGames();
    await loadSessions();
    await loadActiveSession();
}

refreshData();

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


// RAWG zoekfunctie
const rawgSearchForm =
    document.querySelector<HTMLFormElement>("#rawg-search-form");

const rawgGames = new Map<number, RawgGame>();

const resultsContainer =
    document.querySelector<HTMLDivElement>("#rawg-results");

// Games zoeken via RAWG
rawgSearchForm?.addEventListener("submit", async event => {
    event.preventDefault();

    const searchInput =
        document.querySelector<HTMLInputElement>("#rawg-search");

    if (!searchInput || !resultsContainer) return;

    const searchTerm = searchInput.value.trim();

    if (!searchTerm) return;

    resultsContainer.textContent = "Searching games...";
    rawgGames.clear();

    try {
        const response = await fetch(
            `/api/rawg/search?search=${encodeURIComponent(searchTerm)}`
        );

        if (!response.ok) {
            throw new Error("Could not search RAWG");
        }

        const games: RawgGame[] = await response.json();

        if (games.length === 0) {
            resultsContainer.textContent = "No games found.";
            return;
        }

        resultsContainer.replaceChildren();

        games.forEach(game => {
            rawgGames.set(game.id, game);

            // Game card aanmaken
            const card = document.createElement("article");
            card.className = "rawg-game-card";

            // Coverafbeelding toevoegen als de URL betrouwbaar is
            if (game.background_image) {
                try {
                    const imageUrl = new URL(game.background_image);

                    if (
                        imageUrl.protocol === "https:" &&
                        imageUrl.hostname === "media.rawg.io"
                    ) {
                        const image = document.createElement("img");
                        image.className = "rawg-game-cover";
                        image.src = imageUrl.href;
                        image.alt = `Cover of ${game.name}`;
                        image.loading = "lazy";

                        card.appendChild(image);
                    }
                } catch {
                    console.warn("Invalid RAWG cover URL");
                }
            }

            const info = document.createElement("div");
            info.className = "rawg-game-info";

            const title = document.createElement("h3");
            title.textContent = game.name;

            const releaseDate = document.createElement("p");
            releaseDate.textContent =
                `Released: ${game.released ?? "Unknown"}`;

            const addButton = document.createElement("button");
            addButton.type = "button";
            addButton.className = "add-rawg-game";
            addButton.dataset.gameId = String(game.id);
            addButton.textContent = "Add to My Games";

            info.append(title, releaseDate, addButton);
            card.appendChild(info);

            resultsContainer.appendChild(card);
        });

    } catch (error) {
        console.error("RAWG search failed:", error);
        resultsContainer.textContent = "Could not search for games.";
    }
});

// RAWG game toevoegen aan My Games
resultsContainer?.addEventListener("click", async event => {
    const target = event.target;

    if (
        !(target instanceof HTMLButtonElement) ||
        !target.classList.contains("add-rawg-game")
    ) {
        return;
    }

    const gameId = Number(target.dataset.gameId);
    const selectedGame = rawgGames.get(gameId);

    if (!selectedGame) return;

    target.disabled = true;
    target.textContent = "Adding...";

    try {
        // Controleren of het spel al in de collectie zit
        const gamesResponse = await fetch("/api/games");

        if (!gamesResponse.ok) {
            throw new Error("Could not check existing games");
        }

        const existingGames: Game[] = await gamesResponse.json();

        if (existingGames.some(game => game.rawg_id === selectedGame.id)) {
            showNotification("This game is already in My Games.", true);
            target.textContent = "Already added";
            return;
        }

        // Game opslaan in de database
        const response = await fetch("/api/games", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                title: selectedGame.name,
                platform: selectedGame.platform,
                genre: selectedGame.genre,
                status: "planned",
                rawg_id: selectedGame.id,
                cover_url: selectedGame.background_image
            })
        });

        if (response.status === 409) {
            showNotification("This game is already in your collection.", true);
            target.textContent = "Already added";
            return;
        }

        if (!response.ok) {
            throw new Error("Could not add game");
        }

        await refreshData();

        target.textContent = "Added!";
        showNotification(`${selectedGame.name} added to My Games!`);

    } catch (error) {
        console.error("Error adding RAWG game:", error);
        target.disabled = false;
        target.textContent = "Add to My Games";
        showNotification("Could not add game.", true);
    }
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

        if (response.status === 409) {
            showNotification("This game is already in your collection.", true);
            return;
        }

        if (!response.ok) {
            throw new Error("Could not add game");
        }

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

// Speelsessie starten
const startSessionButton =
    document.querySelector<HTMLButtonElement>("#start-session-button");

const stopSessionButton =
    document.querySelector<HTMLButtonElement>("#stop-session-button");

const sessionGameSelect =
    document.querySelector<HTMLSelectElement>("#session-game");

startSessionButton?.addEventListener("click", async () => {
    if (!sessionGameSelect) return;

    const gameId = sessionGameSelect.value;

    if (!gameId) {
        showNotification("Please select a game first.", true);
        return;
    }

    startSessionButton.disabled = true;

    try {
        const response = await fetch(
            `/api/games/${gameId}/sessions/start`,
            {
                method: "POST"
            }
        );

        if (response.status === 409) {
            showNotification("Another session is already active.", true);
            await loadActiveSession();
            return;
        }

        if (!response.ok) {
            throw new Error("Could not start play session");
        }

        await refreshData();
        showNotification("Play session started!");

    } catch (error) {
        console.error("Error starting play session:", error);
        showNotification("Could not start play session.", true);
        await loadActiveSession();

    } finally {
        if (!activeSession) {
            startSessionButton.disabled = false;
        }
    }
});

// Speelsessie stoppen
stopSessionButton?.addEventListener("click", async () => {
    if (!activeSession) return;

    stopSessionButton.disabled = true;

    try {
        const response = await fetch(
            `/api/games/${activeSession.game_id}/sessions/stop`,
            {
                method: "POST"
            }
        );

        if (!response.ok) {
            throw new Error("Could not stop play session");
        }

        await refreshData();
        showNotification("Play session stopped and saved!");

    } catch (error) {
        console.error("Error stopping play session:", error);
        showNotification("Could not stop play session.", true);
        await loadActiveSession();
    }
});

// Speelsessie toevoegen
const addSessionForm =
    document.querySelector<HTMLFormElement>("#add-session-form");

addSessionForm?.addEventListener("submit", async event => {
    event.preventDefault();

    const gameInput = document.querySelector<HTMLSelectElement>("#manual-session-game");    
    const dateInput = document.querySelector<HTMLInputElement>("#session-date");
    const durationInput = document.querySelector<HTMLInputElement>("#session-duration");
    const notesInput = document.querySelector<HTMLTextAreaElement>("#session-notes");

    if (!gameInput || !dateInput || !durationInput || !notesInput) return;

    const gameId = gameInput.value;
    if (!gameId) {
        showNotification("Please select a game first.", true);
        return;
    }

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
        showNotification("Play session successfully added!");

    } catch (error) {
        console.error("Error adding play session:", error);
        showNotification("Could not add play session.", true);
    }
});

// Speelsessie verwijderen

// Speelsessie verwijderen
document.querySelector("#sessions-list")?.addEventListener("click", event => {
    const target = event.target;

    if (!(target instanceof HTMLButtonElement) ||
        !target.classList.contains("delete-session")) return;

    const gameId = target.dataset.gameId;
    const sessionId = target.dataset.sessionId;

    if (!gameId || !sessionId) return;

    openConfirmModal(
        "Are you sure you want to delete this play session?",
        async () => {
            try {
                const response = await fetch(
                    `/api/games/${gameId}/sessions/${sessionId}`,
                    { method: "DELETE" }
                );

                if (!response.ok) {
                    throw new Error("Could not delete play session");
                }

                await refreshData();
                showNotification("Play session successfully deleted!");

            } catch (error) {
                console.error("Error deleting play session:", error);
                showNotification("Could not delete play session.", true);
            }
        }
    );
});

