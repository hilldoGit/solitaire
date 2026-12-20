# Klondike Solitaire

A lightweight, zero-dependency Klondike Solitaire game built with plain HTML, CSS, and JavaScript. Designed to run directly on **GitHub Pages** with no build step required.

## Features

- Standard 52-card Klondike Solitaire rules
- **Draw 1** (1 pass through the deck) and **Draw 3** (3 passes through the deck) modes
- Selectable card back artwork and **Full Screen** view
- Drag-and-drop card stacks (mouse and touch)
- Click-to-select & click-to-move, plus double-click to send a card to a foundation
- Automatically moves Aces to open foundations as soon as they are revealed
- **Undo** (`Ctrl+Z`), **Hint** (`H`), **Auto-Complete**, score tracking, move counter, and timer

## Running Locally

Open `index.html` directly in your browser, or serve the folder with any static server:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Deploying to GitHub Pages

1. Push `index.html`, `styles.css`, and `game.js` to a GitHub repository (e.g., on the `main` branch).
2. In your repository on GitHub, go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Select your branch (`main`) and folder (`/ (root)`), then click **Save**.
5. Your game will be live at `https://<your-username>.github.io/<your-repo>/`.
