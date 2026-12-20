# Klondike Solitaire

A lightweight, zero-dependency Klondike Solitaire game built with plain HTML, CSS, and JavaScript. Designed to run directly on **GitHub Pages** with no build step required.

## Features

- Standard 52-card Klondike Solitaire rules with traditional pip layouts (2–10) and styled court cards (J, Q, K)
- **Pre-deal mode selection:** Choose **Draw 1** (1 pass through the deck) or **Draw 3** (3 passes through the deck) before dealing, followed by a quick deal animation
- **Themes & Card Backs:** 4 table felt themes (Classic Emerald, Midnight Navy, Royal Burgundy, Winter Slate) and 4 card back designs (Classic Blue, Winter Cardinals, Christmas Tree, Honeybee Hive), saved automatically
- **Audio & Animations:** Synthesized Web Audio API sound effects (with mute toggle), smooth deal/pop animations, and a classic cascading bouncing-cards win celebration
- **Stats & Persistence:** Separate Draw 1 and Draw 3 statistics (Played, Won, Win Rate, Best Score, Best Time, Win Streak) plus automatic saving of in-progress games
- Drag-and-drop card stacks (mouse & touch), click-to-select/move, double-click to foundation, automatic Ace moves, **Undo** (`Ctrl+Z`), **Hint** (`H`), **Auto-Complete**, and **Full Screen** view

## Running Locally

Open `index.html` directly in your browser, or serve the folder with any static server:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Deploying to GitHub Pages

1. Push `index.html`, `styles.css`, `game.js`, and `assets/` to a GitHub repository (e.g., on the `main` branch).
2. In your repository on GitHub, go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Select your branch (`main`) and folder (`/ (root)`), then click **Save**.
5. Your game will be live at `https://<your-username>.github.io/<your-repo>/`.
