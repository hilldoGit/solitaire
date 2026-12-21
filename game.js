(() => {
  "use strict";

  const STORAGE_KEYS = {
    prefs: "solitaire_prefs_v1",
    stats: "solitaire_stats_v1",
    game: "solitaire_game_v1",
  };

  const SUITS = [
    { key: "spades", symbol: "\u2660", color: "black" },
    { key: "hearts", symbol: "\u2665", color: "red" },
    { key: "clubs", symbol: "\u2663", color: "black" },
    { key: "diamonds", symbol: "\u2666", color: "red" },
  ];

  const RANK_LABELS = {
    1: "A",
    2: "2",
    3: "3",
    4: "4",
    5: "5",
    6: "6",
    7: "7",
    8: "8",
    9: "9",
    10: "10",
    11: "J",
    12: "Q",
    13: "K",
  };

  const COURT_EMBLEMS = {
    11: "\u2694",
    12: "\u2655",
    13: "\u2654",
  };

  // [x%, y%, flip]
  const PIP_LAYOUTS = {
    2: [
      [50, 20, false],
      [50, 80, true],
    ],
    3: [
      [50, 18, false],
      [50, 50, false],
      [50, 82, true],
    ],
    4: [
      [28, 20, false],
      [72, 20, false],
      [28, 80, true],
      [72, 80, true],
    ],
    5: [
      [28, 20, false],
      [72, 20, false],
      [50, 50, false],
      [28, 80, true],
      [72, 80, true],
    ],
    6: [
      [28, 18, false],
      [72, 18, false],
      [28, 50, false],
      [72, 50, false],
      [28, 82, true],
      [72, 82, true],
    ],
    7: [
      [28, 18, false],
      [72, 18, false],
      [50, 34, false],
      [28, 50, false],
      [72, 50, false],
      [28, 82, true],
      [72, 82, true],
    ],
    8: [
      [28, 18, false],
      [72, 18, false],
      [50, 34, false],
      [28, 50, false],
      [72, 50, false],
      [50, 66, true],
      [28, 82, true],
      [72, 82, true],
    ],
    9: [
      [28, 15, false],
      [72, 15, false],
      [28, 38, false],
      [72, 38, false],
      [50, 50, false],
      [28, 62, true],
      [72, 62, true],
      [28, 85, true],
      [72, 85, true],
    ],
    10: [
      [28, 15, false],
      [72, 15, false],
      [50, 27, false],
      [28, 38, false],
      [72, 38, false],
      [28, 62, true],
      [72, 62, true],
      [50, 73, true],
      [28, 85, true],
      [72, 85, true],
    ],
  };

  function defaultModeStats() {
    return {
      played: 0,
      won: 0,
      bestScore: 0,
      bestTime: null,
      streak: 0,
      bestStreak: 0,
    };
  }

  const prefs = loadJson(STORAGE_KEYS.prefs, {
    cardBack: "classic",
    feltTheme: "emerald",
    soundEnabled: true,
    preferredDrawMode: 1,
    preferredUnlimitedPasses: false,
  });

  const stats = loadJson(STORAGE_KEYS.stats, {
    draw1: defaultModeStats(),
    draw3: defaultModeStats(),
    unlimited: defaultModeStats(),
  });
  if (!stats.draw1) stats.draw1 = defaultModeStats();
  if (!stats.draw3) stats.draw3 = defaultModeStats();
  if (!stats.unlimited) stats.unlimited = defaultModeStats();

  const state = {
    stock: [],
    waste: [],
    foundations: [[], [], [], []],
    tableau: [[], [], [], [], [], [], []],
    score: 0,
    moves: 0,
    drawMode: prefs.preferredDrawMode === 3 ? 3 : 1,
    unlimitedPasses: Boolean(prefs.preferredUnlimitedPasses),
    deckPasses: 1,
    wasteVisibleCount: 0,
    elapsedSeconds: 0,
    started: false,
    won: false,
    active: false,
  };

  let history = [];
  let selected = null;
  let timerId = null;
  let autoCompleteId = null;
  let autoAceTimeoutId = null;
  let dealFinishTimeoutId = null;
  let dealAnimActive = false;
  let popCardId = null;
  let flipCardIds = new Set();
  let activeFlight = null;
  let lastClick = { id: null, time: 0 };
  let dragState = null;
  let activeStatsTab = "draw1";
  let winAnimFrameId = null;
  let winLaunchIntervalId = null;

  const dom = {
    board: document.getElementById("board"),
    stockPile: document.getElementById("stock-pile"),
    wastePile: document.getElementById("waste-pile"),
    foundationPiles: Array.from(document.querySelectorAll(".foundation-pile")),
    tableauPiles: Array.from(document.querySelectorAll(".tableau-pile")),
    modeBadge: document.getElementById("mode-badge"),
    scoreValue: document.getElementById("score-value"),
    movesValue: document.getElementById("moves-value"),
    timeValue: document.getElementById("time-value"),
    themeBtn: document.getElementById("theme-btn"),
    themeModal: document.getElementById("theme-modal"),
    closeThemeBtn: document.getElementById("close-theme-btn"),
    cardBackOptions: Array.from(document.querySelectorAll(".card-back-option")),
    feltOptions: Array.from(document.querySelectorAll(".felt-option")),
    statsBtn: document.getElementById("stats-btn"),
    statsModal: document.getElementById("stats-modal"),
    closeStatsBtn: document.getElementById("close-stats-btn"),
    statsTabs: Array.from(document.querySelectorAll(".stats-tab")),
    statPlayed: document.getElementById("stat-played"),
    statWon: document.getElementById("stat-won"),
    statWinrate: document.getElementById("stat-winrate"),
    statBestScore: document.getElementById("stat-best-score"),
    statBestTime: document.getElementById("stat-best-time"),
    statStreak: document.getElementById("stat-streak"),
    statBestStreak: document.getElementById("stat-best-streak"),
    resetStatsBtn: document.getElementById("reset-stats-btn"),
    soundBtn: document.getElementById("sound-btn"),
    fullscreenBtn: document.getElementById("fullscreen-btn"),
    controlsBar: document.getElementById("controls-bar"),
    menuToggleBtn: document.getElementById("menu-toggle-btn"),
    menuDrawer: document.getElementById("menu-drawer"),
    menuBackdrop: document.getElementById("menu-backdrop"),
    undoBtn: document.getElementById("undo-btn"),
    hintBtn: document.getElementById("hint-btn"),
    autoCompleteBtn: document.getElementById("autocomplete-btn"),
    newGameBtn: document.getElementById("new-game-btn"),
    newDealModal: document.getElementById("new-deal-modal"),
    newDealSubtitle: document.getElementById("new-deal-subtitle"),
    cancelDealBtn: document.getElementById("cancel-deal-btn"),
    dealDraw1Btn: document.getElementById("deal-draw1-btn"),
    dealDraw3Btn: document.getElementById("deal-draw3-btn"),
    dealDraw1Desc: document.getElementById("deal-draw1-desc"),
    dealDraw3Desc: document.getElementById("deal-draw3-desc"),
    unlimitedPassesCheckbox: document.getElementById("unlimited-passes-checkbox"),
    exhaustedModal: document.getElementById("exhausted-modal"),
    exhaustedCancelBtn: document.getElementById("exhausted-cancel-btn"),
    exhaustedNewGameBtn: document.getElementById("exhausted-new-game-btn"),
    dragLayer: document.getElementById("drag-layer"),
    winCanvas: document.getElementById("win-canvas"),
    winModal: document.getElementById("win-modal"),
    winScore: document.getElementById("win-score"),
    winMoves: document.getElementById("win-moves"),
    winTime: document.getElementById("win-time"),
    playAgainBtn: document.getElementById("play-again-btn"),
  };

  // --- Storage Helpers ---
  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return { ...fallback, ...JSON.parse(raw) };
    } catch {
      return fallback;
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota / privacy errors
    }
  }

  function saveStats() {
    try {
      localStorage.setItem(STORAGE_KEYS.stats, JSON.stringify(stats));
    } catch {
      // Ignore storage errors
    }
  }

  function saveGameState() {
    try {
      if (!state.active || state.won) {
        localStorage.removeItem(STORAGE_KEYS.game);
        return;
      }
      localStorage.setItem(
        STORAGE_KEYS.game,
        JSON.stringify({
          stock: state.stock,
          waste: state.waste,
          foundations: state.foundations,
          tableau: state.tableau,
          score: state.score,
          moves: state.moves,
          drawMode: state.drawMode,
          unlimitedPasses: state.unlimitedPasses,
          deckPasses: state.deckPasses,
          wasteVisibleCount: state.wasteVisibleCount,
          elapsedSeconds: state.elapsedSeconds,
          started: state.started,
          history: history.slice(-50),
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  function tryLoadSavedGame() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.game);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (
        !saved ||
        !Array.isArray(saved.stock) ||
        !Array.isArray(saved.waste) ||
        !Array.isArray(saved.foundations) ||
        saved.foundations.length !== 4 ||
        !Array.isArray(saved.tableau) ||
        saved.tableau.length !== 7
      ) {
        return false;
      }
      const totalCards =
        saved.stock.length +
        saved.waste.length +
        saved.foundations.reduce((sum, p) => sum + p.length, 0) +
        saved.tableau.reduce((sum, p) => sum + p.length, 0);
      if (totalCards !== 52) {
        localStorage.removeItem(STORAGE_KEYS.game);
        return false;
      }
      state.stock = saved.stock;
      state.waste = saved.waste;
      state.foundations = saved.foundations;
      state.tableau = saved.tableau;
      state.score = Number(saved.score) || 0;
      state.moves = Number(saved.moves) || 0;
      state.drawMode = saved.drawMode === 3 ? 3 : 1;
      state.unlimitedPasses = Boolean(saved.unlimitedPasses);
      state.deckPasses = Number(saved.deckPasses) || 1;
      state.wasteVisibleCount =
        typeof saved.wasteVisibleCount === "number"
          ? saved.wasteVisibleCount
          : Math.min(state.drawMode === 3 ? 3 : 1, state.waste.length);
      state.elapsedSeconds = Number(saved.elapsedSeconds) || 0;
      state.started = Boolean(saved.started);
      state.won = false;
      state.active = true;
      history = Array.isArray(saved.history) ? saved.history : [];
      if (state.started && document.visibilityState === "visible") {
        startTimerInterval();
      }
      return true;
    } catch {
      return false;
    }
  }

  // --- Synthesized Web Audio Engine ---
  const sound = (() => {
    let ctx = null;

    function getCtx() {
      if (!prefs.soundEnabled) return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) {
        ctx = new AudioCtx();
      }
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function playNoise(duration, filterFreq, gainPeak, delay = 0) {
      const c = getCtx();
      if (!c) return;
      const now = c.currentTime + delay;
      const bufferSize = Math.max(1, Math.floor(c.sampleRate * duration));
      const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }

      const src = c.createBufferSource();
      src.buffer = buffer;

      const filter = c.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(filterFreq, now);
      filter.Q.setValueAtTime(1.2, now);

      const gain = c.createGain();
      gain.gain.setValueAtTime(gainPeak, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      src.start(now);
      src.stop(now + duration);
    }

    function playTone(freq, duration, type, gainPeak, delay = 0) {
      const c = getCtx();
      if (!c) return;
      const now = c.currentTime + delay;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    return {
      deal(delay = 0) {
        playNoise(0.04, 1700, 0.07, delay);
      },
      flip() {
        playNoise(0.035, 2200, 0.08);
      },
      place() {
        playTone(170, 0.06, "triangle", 0.09);
        playNoise(0.028, 1100, 0.05);
      },
      foundation(rank = 1) {
        const baseFreq = 440 * Math.pow(2, (rank - 1) / 12);
        playTone(baseFreq, 0.16, "sine", 0.09);
        playTone(baseFreq * 1.5, 0.14, "triangle", 0.04, 0.03);
      },
      win() {
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
        notes.forEach((n, idx) => {
          playTone(n, 0.28, "triangle", 0.1, idx * 0.09);
        });
      },
    };
  })();

  // --- Deck & Game Rules ---
  function createDeck() {
    const deck = [];
    for (const suit of SUITS) {
      for (let rank = 1; rank <= 13; rank++) {
        deck.push({
          id: `${suit.key}-${rank}`,
          suit: suit.key,
          symbol: suit.symbol,
          color: suit.color,
          rank,
          faceUp: false,
        });
      }
    }
    return deck;
  }

  function shuffle(cards) {
    const copy = cards.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function cloneSnapshot() {
    return {
      stock: state.stock.map((c) => ({ ...c })),
      waste: state.waste.map((c) => ({ ...c })),
      foundations: state.foundations.map((pile) => pile.map((c) => ({ ...c }))),
      tableau: state.tableau.map((pile) => pile.map((c) => ({ ...c }))),
      score: state.score,
      moves: state.moves,
      deckPasses: state.deckPasses,
      wasteVisibleCount: state.wasteVisibleCount,
    };
  }

  function pushHistory() {
    history.push(cloneSnapshot());
    if (history.length > 200) {
      history.shift();
    }
  }

  function stopTimer() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function startTimerInterval() {
    stopTimer();
    timerId = setInterval(() => {
      state.elapsedSeconds += 1;
      dom.timeValue.textContent = formatTime(state.elapsedSeconds);
      if (state.elapsedSeconds % 5 === 0) {
        saveGameState();
      }
    }, 1000);
  }

  function stopAutoComplete() {
    if (autoCompleteId !== null) {
      clearTimeout(autoCompleteId);
      autoCompleteId = null;
    }
  }

  function cancelActiveFlight() {
    if (!activeFlight) return;
    clearTimeout(activeFlight.timeoutId);
    if (activeFlight.el && activeFlight.el.parentElement) {
      activeFlight.el.remove();
    }
    activeFlight = null;
  }

  function animateCardFlight(card, fromRect, toRect, durationMs, onComplete) {
    cancelActiveFlight();
    if (!fromRect || !toRect) {
      onComplete();
      return;
    }

    const clone = createCardElement(card, {
      zone: "flight",
      index: 0,
      cardIndex: 0,
      interactive: false,
    });
    clone.classList.remove("selected", "pop-in", "flip-in", "dealing");
    clone.classList.add("flying-card");
    clone.style.left = `${fromRect.left}px`;
    clone.style.top = `${fromRect.top}px`;
    clone.style.transform = "translate3d(0, 0, 0) scale(1.04)";
    clone.style.transition = `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`;

    dom.dragLayer.appendChild(clone);

    const dx = toRect.left - fromRect.left;
    const dy = toRect.top - fromRect.top;

    // Force initial frame before transitioning
    clone.getBoundingClientRect();
    requestAnimationFrame(() => {
      clone.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(1)`;
    });

    const timeoutId = setTimeout(() => {
      if (clone.parentElement) clone.remove();
      activeFlight = null;
      onComplete();
    }, durationMs + 24);

    activeFlight = { el: clone, timeoutId };
  }

  function stopAutoMoveAces() {
    if (autoAceTimeoutId !== null) {
      clearTimeout(autoAceTimeoutId);
      autoAceTimeoutId = null;
    }
  }

  function stopDealAnimation() {
    if (dealFinishTimeoutId !== null) {
      clearTimeout(dealFinishTimeoutId);
      dealFinishTimeoutId = null;
    }
    dealAnimActive = false;
  }

  function getStatsBucket(mode = state.drawMode, unlimited = state.unlimitedPasses) {
    if (unlimited) return stats.unlimited;
    return mode === 3 ? stats.draw3 : stats.draw1;
  }

  function recordNewGameStarted(mode, unlimited) {
    // If abandoning an unfinished active game, reset that mode's current streak
    if (state.active && !state.won) {
      getStatsBucket(state.drawMode, state.unlimitedPasses).streak = 0;
    }
    const bucket = getStatsBucket(mode, unlimited);
    bucket.played += 1;
    saveStats();
  }

  function recordGameWon() {
    const bucket = getStatsBucket(state.drawMode, state.unlimitedPasses);
    bucket.won += 1;
    bucket.streak += 1;
    if (bucket.streak > bucket.bestStreak) {
      bucket.bestStreak = bucket.streak;
    }
    if (state.score > bucket.bestScore) {
      bucket.bestScore = state.score;
    }
    if (bucket.bestTime === null || state.elapsedSeconds < bucket.bestTime) {
      bucket.bestTime = state.elapsedSeconds;
    }
    saveStats();
  }

  function findExposedAce() {
    if (state.waste.length > 0) {
      const topWaste = state.waste[state.waste.length - 1];
      if (topWaste.rank === 1) {
        return { zone: "waste", index: 0, cardIndex: state.waste.length - 1 };
      }
    }
    for (let col = 0; col < 7; col++) {
      const pile = state.tableau[col];
      if (pile.length === 0) continue;
      const top = pile[pile.length - 1];
      if (top.faceUp && top.rank === 1) {
        return { zone: "tableau", index: col, cardIndex: pile.length - 1 };
      }
    }
    return null;
  }

  function popWasteCard() {
    const card = state.waste.pop();
    if (state.waste.length === 0) {
      state.wasteVisibleCount = 0;
    } else if (state.drawMode === 3) {
      state.wasteVisibleCount = Math.max(1, state.wasteVisibleCount - 1);
    } else {
      state.wasteVisibleCount = 1;
    }
    return card;
  }

  function moveOneExposedAce() {
    if (activeFlight) return false;
    const source = findExposedAce();
    if (!source) return false;
    if (
      dragState &&
      dragState.source.zone === source.zone &&
      dragState.source.index === source.index
    ) {
      return false;
    }

    const foundationIndex = state.foundations.findIndex((pile) => pile.length === 0);
    if (foundationIndex === -1) return false;

    const sourceEl = findSourceElement(source);
    const fromRect = sourceEl ? sourceEl.getBoundingClientRect() : null;
    const toRect = dom.foundationPiles[foundationIndex].getBoundingClientRect();

    let ace;
    let revealedCard = null;
    if (source.zone === "waste") {
      ace = popWasteCard();
    } else {
      ace = state.tableau[source.index].pop();
      const sourcePile = state.tableau[source.index];
      if (sourcePile.length > 0 && !sourcePile[sourcePile.length - 1].faceUp) {
        revealedCard = sourcePile[sourcePile.length - 1];
      }
    }

    if (selected && selected.zone === source.zone && selected.index === source.index) {
      selected = null;
    }

    // Re-render without the Ace while it flies to the foundation
    render();
    sound.flip();

    animateCardFlight(ace, fromRect, toRect, 360, () => {
      if (revealedCard) {
        revealedCard.faceUp = true;
        state.score += 5;
        flipCardIds.add(revealedCard.id);
      }
      state.foundations[foundationIndex].push(ace);
      state.score += 10;
      popCardId = ace.id;
      sound.foundation(1);
      checkWin();
      saveGameState();
      render();
      scheduleAutoMoveAces(480);
    });

    return true;
  }

  function scheduleAutoMoveAces(delay = 440) {
    stopAutoMoveAces();
    if (state.won || !state.active || activeFlight || !findExposedAce()) return;
    autoAceTimeoutId = setTimeout(() => {
      autoAceTimeoutId = null;
      if (state.won || activeFlight) return;
      moveOneExposedAce();
    }, delay);
  }

  function ensureTimerStarted() {
    if (state.started || state.won) return;
    state.started = true;
    startTimerInterval();
  }

  function formatTime(seconds) {
    if (seconds === null || seconds === undefined) return "--:--";
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function updateDealModeDescriptions() {
    const unlimited = dom.unlimitedPassesCheckbox.checked;
    dom.dealDraw1Desc.textContent = unlimited
      ? "Flip 1 card at a time \u00B7 Unlimited passes"
      : "Flip 1 card at a time \u00B7 1 pass through the deck";
    dom.dealDraw3Desc.textContent = unlimited
      ? "Flip 3 cards at a time \u00B7 Unlimited passes"
      : "Flip 3 cards at a time \u00B7 3 passes through the deck";
  }

  function openNewDealModal(allowCancel) {
    dom.cancelDealBtn.classList.toggle("hidden", !allowCancel);
    dom.newDealSubtitle.textContent = allowCancel
      ? "Starting a new deal will end your current hand. Pick Draw 1 or Draw 3:"
      : "Choose your draw mode before dealing so your stats stay accurate.";

    dom.unlimitedPassesCheckbox.checked = Boolean(prefs.preferredUnlimitedPasses);
    updateDealModeDescriptions();

    dom.dealDraw1Btn.classList.toggle("preferred", prefs.preferredDrawMode === 1);
    dom.dealDraw3Btn.classList.toggle("preferred", prefs.preferredDrawMode === 3);
    dom.newDealModal.classList.remove("hidden");
  }

  function closeNewDealModal() {
    dom.newDealModal.classList.add("hidden");
  }

  function openExhaustedModal() {
    dom.exhaustedModal.classList.remove("hidden");
  }

  function closeExhaustedModal() {
    dom.exhaustedModal.classList.add("hidden");
  }

  function startNewGame(chosenDrawMode, unlimitedPasses = dom.unlimitedPassesCheckbox.checked) {
    stopTimer();
    stopAutoComplete();
    stopAutoMoveAces();
    cancelActiveFlight();
    stopDealAnimation();
    stopWinCelebration();
    closeNewDealModal();
    closeExhaustedModal();

    const mode = chosenDrawMode === 3 ? 3 : 1;
    const unlimited = Boolean(unlimitedPasses);
    recordNewGameStarted(mode, unlimited);

    prefs.preferredDrawMode = mode;
    prefs.preferredUnlimitedPasses = unlimited;
    savePrefs();

    selected = null;
    dragState = null;
    history = [];
    popCardId = null;

    const deck = shuffle(createDeck());
    state.stock = [];
    state.waste = [];
    state.foundations = [[], [], [], []];
    state.tableau = [[], [], [], [], [], [], []];
    state.score = 0;
    state.moves = 0;
    state.drawMode = mode;
    state.unlimitedPasses = unlimited;
    state.deckPasses = 1;
    state.wasteVisibleCount = 0;
    state.elapsedSeconds = 0;
    state.started = false;
    state.won = false;
    state.active = true;

    let cursor = 0;
    for (let col = 0; col < 7; col++) {
      for (let row = 0; row <= col; row++) {
        const card = deck[cursor++];
        card.faceUp = row === col;
        state.tableau[col].push(card);
      }
    }

    while (cursor < deck.length) {
      const card = deck[cursor++];
      card.faceUp = false;
      state.stock.push(card);
    }

    dom.winModal.classList.add("hidden");

    // Trigger quick deal animation + crisp deal audio
    dealAnimActive = true;
    render();
    for (let i = 0; i < 8; i++) {
      sound.deal(i * 0.055);
    }

    saveGameState();

    dealFinishTimeoutId = setTimeout(() => {
      dealFinishTimeoutId = null;
      dealAnimActive = false;
      scheduleAutoMoveAces(520);
    }, 620);
  }

  function canMoveToFoundation(cards, foundationIndex) {
    if (cards.length !== 1) return false;
    const card = cards[0];
    const pile = state.foundations[foundationIndex];
    if (pile.length === 0) {
      return card.rank === 1;
    }
    const top = pile[pile.length - 1];
    return top.suit === card.suit && card.rank === top.rank + 1;
  }

  function canMoveToTableau(cards, tableauIndex) {
    if (cards.length === 0) return false;
    const leading = cards[0];
    const pile = state.tableau[tableauIndex];
    if (pile.length === 0) {
      return leading.rank === 13;
    }
    const top = pile[pile.length - 1];
    if (!top.faceUp) return false;
    return top.color !== leading.color && leading.rank === top.rank - 1;
  }

  function getCardsFromSource(source) {
    if (source.zone === "waste") {
      if (state.waste.length === 0) return [];
      return [state.waste[state.waste.length - 1]];
    }
    if (source.zone === "foundation") {
      const pile = state.foundations[source.index];
      if (pile.length === 0) return [];
      return [pile[pile.length - 1]];
    }
    if (source.zone === "tableau") {
      const pile = state.tableau[source.index];
      if (source.cardIndex < 0 || source.cardIndex >= pile.length) return [];
      if (!pile[source.cardIndex].faceUp) return [];
      return pile.slice(source.cardIndex);
    }
    return [];
  }

  function canMove(source, target) {
    if (source.zone === target.zone && source.index === target.index) {
      return false;
    }
    const cards = getCardsFromSource(source);
    if (cards.length === 0) return false;

    if (target.zone === "foundation") {
      return canMoveToFoundation(cards, target.index);
    }
    if (target.zone === "tableau") {
      return canMoveToTableau(cards, target.index);
    }
    return false;
  }

  function executeMove(source, target) {
    if (!canMove(source, target)) return false;

    stopDealAnimation();
    ensureTimerStarted();
    pushHistory();

    let movedCards = [];
    if (source.zone === "waste") {
      movedCards = [popWasteCard()];
    } else if (source.zone === "foundation") {
      movedCards = [state.foundations[source.index].pop()];
    } else if (source.zone === "tableau") {
      movedCards = state.tableau[source.index].splice(source.cardIndex);
    }

    if (target.zone === "foundation") {
      state.foundations[target.index].push(movedCards[0]);
      if (source.zone === "waste" || source.zone === "tableau") {
        state.score += 10;
      }
      popCardId = movedCards[0].id;
      sound.foundation(movedCards[0].rank);
    } else if (target.zone === "tableau") {
      state.tableau[target.index].push(...movedCards);
      if (source.zone === "waste") {
        state.score += 5;
      } else if (source.zone === "foundation") {
        state.score = Math.max(0, state.score - 15);
      }
      popCardId = null;
      sound.place();
    }

    if (source.zone === "tableau") {
      const sourcePile = state.tableau[source.index];
      if (sourcePile.length > 0 && !sourcePile[sourcePile.length - 1].faceUp) {
        sourcePile[sourcePile.length - 1].faceUp = true;
        flipCardIds.add(sourcePile[sourcePile.length - 1].id);
        state.score += 5;
      }
    }

    state.moves += 1;
    selected = null;
    checkWin();
    saveGameState();
    render();
    scheduleAutoMoveAces(440);
    return true;
  }

  function getMaxDeckPasses() {
    if (state.unlimitedPasses) return Infinity;
    return state.drawMode === 3 ? 3 : 1;
  }

  function canRecycleStock() {
    return state.waste.length > 0 && (state.unlimitedPasses || state.deckPasses < getMaxDeckPasses());
  }

  function drawFromStock() {
    if (!state.active || state.won) return;
    stopDealAnimation();
    stopAutoComplete();
    selected = null;

    if (state.stock.length === 0) {
      if (!canRecycleStock()) {
        openExhaustedModal();
        return;
      }
      ensureTimerStarted();
      pushHistory();
      while (state.waste.length > 0) {
        const card = state.waste.pop();
        card.faceUp = false;
        state.stock.push(card);
      }
      state.deckPasses += 1;
      state.wasteVisibleCount = 0;
      state.moves += 1;
      popCardId = null;
      sound.deal();
      saveGameState();
      render();
      return;
    }

    ensureTimerStarted();
    pushHistory();
    const count = Math.min(state.drawMode, state.stock.length);
    let lastCard = null;
    for (let i = 0; i < count; i++) {
      const card = state.stock.pop();
      card.faceUp = true;
      state.waste.push(card);
      flipCardIds.add(card.id);
      lastCard = card;
    }
    state.wasteVisibleCount = state.drawMode === 3 ? count : 1;
    popCardId = null;
    sound.flip();
    state.moves += 1;
    saveGameState();
    render();
    scheduleAutoMoveAces(460);
  }

  function undo() {
    if (history.length === 0) return;
    stopAutoComplete();
    stopAutoMoveAces();
    cancelActiveFlight();
    stopDealAnimation();
    const prev = history.pop();
    state.stock = prev.stock;
    state.waste = prev.waste;
    state.foundations = prev.foundations;
    state.tableau = prev.tableau;
    state.score = prev.score;
    state.moves = prev.moves;
    state.deckPasses = prev.deckPasses;
    state.wasteVisibleCount = prev.wasteVisibleCount;
    state.won = false;
    selected = null;
    popCardId = null;
    dom.winModal.classList.add("hidden");
    sound.flip();
    saveGameState();
    render();
    scheduleAutoMoveAces(520);
  }

  function tryAutoMoveToFoundation(source) {
    const cards = getCardsFromSource(source);
    if (cards.length !== 1) return false;
    for (let f = 0; f < 4; f++) {
      if (canMoveToFoundation(cards, f)) {
        return executeMove(source, { zone: "foundation", index: f });
      }
    }
    return false;
  }

  function isAutoCompleteAvailable() {
    if (!state.active || state.won) return false;
    if (state.stock.length > 0 || state.waste.length > 0) return false;
    return state.tableau.every((pile) => pile.every((card) => card.faceUp));
  }

  function runAutoComplete() {
    if (!isAutoCompleteAvailable() || autoCompleteId !== null || activeFlight) return;
    selected = null;

    function stepAutoComplete() {
      if (state.won) {
        stopAutoComplete();
        return;
      }

      let bestMove = null;
      for (let col = 0; col < 7; col++) {
        const pile = state.tableau[col];
        if (pile.length === 0) continue;
        const card = pile[pile.length - 1];
        for (let f = 0; f < 4; f++) {
          if (canMoveToFoundation([card], f)) {
            if (!bestMove || card.rank < bestMove.rank) {
              bestMove = {
                card,
                rank: card.rank,
                source: { zone: "tableau", index: col, cardIndex: pile.length - 1 },
                target: { zone: "foundation", index: f },
              };
            }
          }
        }
      }

      if (!bestMove) {
        stopAutoComplete();
        return;
      }

      const sourceEl = findSourceElement(bestMove.source);
      const fromRect = sourceEl ? sourceEl.getBoundingClientRect() : null;
      const toRect = dom.foundationPiles[bestMove.target.index].getBoundingClientRect();

      pushHistory();
      const moved = state.tableau[bestMove.source.index].pop();
      render();
      sound.flip();

      animateCardFlight(moved, fromRect, toRect, 220, () => {
        state.foundations[bestMove.target.index].push(moved);
        state.score += 10;
        state.moves += 1;
        popCardId = moved.id;
        sound.foundation(moved.rank);
        checkWin();
        saveGameState();
        render();
        if (!state.won) {
          autoCompleteId = setTimeout(stepAutoComplete, 60);
        } else {
          stopAutoComplete();
        }
      });
    }

    stepAutoComplete();
  }

  function checkWin() {
    const totalFoundationCards = state.foundations.reduce((sum, pile) => sum + pile.length, 0);
    if (totalFoundationCards === 52 && !state.won) {
      state.won = true;
      stopTimer();
      stopAutoComplete();
      stopAutoMoveAces();
      recordGameWon();
      saveGameState();
      sound.win();

      dom.winScore.textContent = String(state.score);
      dom.winMoves.textContent = String(state.moves);
      dom.winTime.textContent = formatTime(state.elapsedSeconds);
      dom.winModal.classList.remove("hidden");
      startWinCelebration();
    }
  }

  // --- Classic Bouncing Cards Win Celebration ---
  function startWinCelebration() {
    stopWinCelebration();
    const canvas = dom.winCanvas;
    canvas.classList.remove("hidden");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const cardWidth = Math.max(66, Math.min(104, width * 0.08));
    const cardHeight = cardWidth * 1.4;
    const origins = dom.foundationPiles.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top };
    });

    const deckQueue = [];
    for (let rank = 13; rank >= 1; rank--) {
      for (let f = 0; f < 4; f++) {
        const suit = SUITS[f];
        deckQueue.push({
          rank: RANK_LABELS[rank],
          symbol: suit.symbol,
          color: suit.color === "red" ? "#c92535" : "#1b222c",
          origin: origins[f] || { x: width * 0.5, y: 120 },
        });
      }
    }

    const activeCards = [];
    let launchIdx = 0;

    function launchNext() {
      if (launchIdx >= deckQueue.length) {
        launchIdx = 0;
      }
      const item = deckQueue[launchIdx++];
      const vx = (Math.random() < 0.5 ? -1 : 1) * (2.6 + Math.random() * 4.2);
      const vy = -(3.2 + Math.random() * 4.5);
      activeCards.push({
        x: item.origin.x,
        y: item.origin.y,
        vx,
        vy,
        rank: item.rank,
        symbol: item.symbol,
        color: item.color,
      });
    }

    function drawCardFace(c) {
      const r = 8;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(c.x + r, c.y);
      ctx.lineTo(c.x + cardWidth - r, c.y);
      ctx.quadraticCurveTo(c.x + cardWidth, c.y, c.x + cardWidth, c.y + r);
      ctx.lineTo(c.x + cardWidth, c.y + cardHeight - r);
      ctx.quadraticCurveTo(c.x + cardWidth, c.y + cardHeight, c.x + cardWidth - r, c.y + cardHeight);
      ctx.lineTo(c.x + r, c.y + cardHeight);
      ctx.quadraticCurveTo(c.x, c.y + cardHeight, c.x, c.y + cardHeight - r);
      ctx.lineTo(c.x, c.y + r);
      ctx.quadraticCurveTo(c.x, c.y, c.x + r, c.y);
      ctx.closePath();

      ctx.fillStyle = "#fcfcfa";
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = "#9aa3ad";
      ctx.stroke();

      ctx.fillStyle = c.color;
      ctx.font = `700 ${Math.round(cardWidth * 0.2)}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(c.rank, c.x + 7, c.y + 6);
      ctx.fillText(c.symbol, c.x + 7, c.y + 6 + cardWidth * 0.21);

      ctx.font = `${Math.round(cardWidth * 0.44)}px serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(c.symbol, c.x + cardWidth / 2, c.y + cardHeight / 2 + 4);
      ctx.restore();
    }

    launchNext();
    winLaunchIntervalId = setInterval(() => {
      if (activeCards.length < 18) {
        launchNext();
      }
    }, 260);

    function step() {
      for (let i = activeCards.length - 1; i >= 0; i--) {
        const c = activeCards[i];
        c.x += c.vx;
        c.y += c.vy;
        c.vy += 0.46;

        if (c.y + cardHeight > height) {
          c.y = height - cardHeight;
          c.vy = -Math.abs(c.vy) * 0.8;
          if (Math.abs(c.vy) < 1.5) {
            c.vy = -4;
          }
        }

        drawCardFace(c);

        if (c.x < -cardWidth - 20 || c.x > width + 20) {
          activeCards.splice(i, 1);
        }
      }
      winAnimFrameId = requestAnimationFrame(step);
    }

    winAnimFrameId = requestAnimationFrame(step);
  }

  function stopWinCelebration() {
    if (winAnimFrameId !== null) {
      cancelAnimationFrame(winAnimFrameId);
      winAnimFrameId = null;
    }
    if (winLaunchIntervalId !== null) {
      clearInterval(winLaunchIntervalId);
      winLaunchIntervalId = null;
    }
    dom.winCanvas.classList.add("hidden");
  }

  // --- Hints ---
  function findHint() {
    for (let col = 0; col < 7; col++) {
      const pile = state.tableau[col];
      if (pile.length === 0) continue;
      const source = { zone: "tableau", index: col, cardIndex: pile.length - 1 };
      for (let f = 0; f < 4; f++) {
        if (canMove(source, { zone: "foundation", index: f })) {
          return { source, target: { zone: "foundation", index: f } };
        }
      }
    }

    if (state.waste.length > 0) {
      const source = { zone: "waste", index: 0, cardIndex: state.waste.length - 1 };
      for (let f = 0; f < 4; f++) {
        if (canMove(source, { zone: "foundation", index: f })) {
          return { source, target: { zone: "foundation", index: f } };
        }
      }
    }

    for (let col = 0; col < 7; col++) {
      const pile = state.tableau[col];
      const firstFaceUp = pile.findIndex((c) => c.faceUp);
      if (firstFaceUp === -1) continue;
      const card = pile[firstFaceUp];
      const source = { zone: "tableau", index: col, cardIndex: firstFaceUp };

      for (let dest = 0; dest < 7; dest++) {
        if (dest === col) continue;
        if (firstFaceUp === 0 && card.rank === 13 && state.tableau[dest].length === 0) {
          continue;
        }
        if (canMove(source, { zone: "tableau", index: dest })) {
          return { source, target: { zone: "tableau", index: dest } };
        }
      }
    }

    if (state.waste.length > 0) {
      const source = { zone: "waste", index: 0, cardIndex: state.waste.length - 1 };
      for (let dest = 0; dest < 7; dest++) {
        if (canMove(source, { zone: "tableau", index: dest })) {
          return { source, target: { zone: "tableau", index: dest } };
        }
      }
    }

    if (state.stock.length > 0 || canRecycleStock()) {
      return { source: { zone: "stock", index: 0 }, target: null };
    }

    return null;
  }

  function showHint() {
    clearHintHighlights();
    const hint = findHint();
    if (!hint) return;

    if (hint.source.zone === "stock") {
      dom.stockPile.classList.add("hint-highlight");
      setTimeout(clearHintHighlights, 1400);
      return;
    }

    const sourceEl = findSourceElement(hint.source);
    const targetEl = findTargetElement(hint.target);
    if (sourceEl) sourceEl.classList.add("hint-highlight");
    if (targetEl) targetEl.classList.add("hint-highlight");
    setTimeout(clearHintHighlights, 1400);
  }

  function clearHintHighlights() {
    document.querySelectorAll(".hint-highlight").forEach((el) => {
      el.classList.remove("hint-highlight");
    });
  }

  function findSourceElement(source) {
    if (source.zone === "waste") {
      return dom.wastePile.querySelector(".card:last-child");
    }
    if (source.zone === "tableau") {
      const pileEl = dom.tableauPiles[source.index];
      return pileEl.querySelector(`.card[data-card-index="${source.cardIndex}"]`);
    }
    if (source.zone === "foundation") {
      return dom.foundationPiles[source.index].querySelector(".card:last-child");
    }
    return null;
  }

  function findTargetElement(target) {
    if (!target) return null;
    if (target.zone === "foundation") {
      const pileEl = dom.foundationPiles[target.index];
      return pileEl.querySelector(".card:last-child") || pileEl;
    }
    if (target.zone === "tableau") {
      const pileEl = dom.tableauPiles[target.index];
      return pileEl.querySelector(".card:last-child") || pileEl;
    }
    return null;
  }

  // --- Traditional Card Face Rendering ---
  function buildCardCenterMarkup(card) {
    const rankLabel = RANK_LABELS[card.rank];
    if (card.rank === 1) {
      return `<div class="card-ace-center" aria-hidden="true">${card.symbol}</div>`;
    }
    if (card.rank >= 11) {
      const emblem = COURT_EMBLEMS[card.rank] || "";
      return `
        <div class="card-court" aria-hidden="true">
          <span class="card-court-emblem">${emblem}</span>
          <span class="card-court-letter">${rankLabel}</span>
          <span class="card-court-suit">${card.symbol}</span>
        </div>
      `;
    }
    const coords = PIP_LAYOUTS[card.rank] || [];
    const pipsHtml = coords
      .map(
        ([x, y, flip]) =>
          `<span class="pip${flip ? " flip" : ""}" style="left:${x}%;top:${y}%">${card.symbol}</span>`
      )
      .join("");
    return `<div class="card-pips" aria-hidden="true">${pipsHtml}</div>`;
  }

  function createCardElement(card, meta) {
    const el = document.createElement("div");
    el.className = `card ${card.faceUp ? `face-up ${card.color}` : "face-down"}`;
    el.dataset.cardId = card.id;
    el.dataset.zone = meta.zone;
    el.dataset.index = String(meta.index);
    el.dataset.cardIndex = String(meta.cardIndex);

    if (popCardId && card.id === popCardId && meta.interactive !== false) {
      el.classList.add("pop-in");
    }
    if (flipCardIds.has(card.id) && meta.interactive !== false) {
      el.classList.add("flip-in");
    }

    if (card.faceUp) {
      const rankLabel = RANK_LABELS[card.rank];
      el.setAttribute("aria-label", `${rankLabel} of ${card.suit}`);
      el.innerHTML = `
        <div class="card-corner top">
          <span class="card-rank">${rankLabel}</span>
          <span class="card-suit-small">${card.symbol}</span>
        </div>
        ${buildCardCenterMarkup(card)}
        <div class="card-mobile-center" aria-hidden="true">${card.symbol}</div>
        <div class="card-corner bottom" aria-hidden="true">
          <span class="card-rank">${rankLabel}</span>
          <span class="card-suit-small">${card.symbol}</span>
        </div>
      `;

      if (
        selected &&
        selected.zone === meta.zone &&
        selected.index === meta.index &&
        ((meta.zone === "tableau" && meta.cardIndex >= selected.cardIndex) ||
          (meta.zone !== "tableau" && meta.cardIndex === selected.cardIndex))
      ) {
        el.classList.add("selected");
      }

      if (meta.interactive !== false) {
        el.addEventListener("pointerdown", (e) => handleCardPointerDown(e, meta, card));
      }
    }

    return el;
  }

  function isCompactLandscape() {
    return window.innerWidth > window.innerHeight && window.innerHeight <= 620;
  }

  function getCardOffsets() {
    const cardWidth = dom.stockPile.getBoundingClientRect().width || 100;
    const compact = isCompactLandscape();
    const smallMobile = window.innerWidth <= 680 || (compact && window.innerHeight <= 540);
    return {
      cardWidth,
      cardHeight: Math.round(cardWidth * 1.4),
      faceDownStep: Math.max(compact ? 5 : 8, Math.round(cardWidth * (compact ? 0.095 : 0.14))),
      faceUpStep: Math.max(
        smallMobile ? 22 : 24,
        Math.round(cardWidth * (smallMobile ? 0.39 : 0.3))
      ),
      wasteStep: Math.max(compact ? 16 : 18, Math.round(cardWidth * 0.28)),
    };
  }

  function render() {
    dom.modeBadge.textContent = state.unlimitedPasses
      ? `Draw ${state.drawMode} \u00B7 \u221E`
      : `Draw ${state.drawMode}`;
    dom.scoreValue.textContent = String(state.score);
    dom.movesValue.textContent = String(state.moves);
    dom.timeValue.textContent = formatTime(state.elapsedSeconds);
    dom.undoBtn.disabled = history.length === 0;
    dom.autoCompleteBtn.classList.toggle("hidden", !isAutoCompleteAvailable());

    // Render Stock
    dom.stockPile.innerHTML = "";
    const maxPasses = getMaxDeckPasses();
    const passesLeft = state.unlimitedPasses ? Infinity : maxPasses - state.deckPasses;
    if (state.stock.length > 0) {
      dom.stockPile.classList.remove("stock-exhausted");
      dom.stockPile.removeAttribute("title");
      dom.stockPile.setAttribute(
        "aria-label",
        state.unlimitedPasses
          ? `Stock pile: ${state.stock.length} cards remaining (unlimited passes)`
          : `Stock pile: ${state.stock.length} cards remaining (pass ${state.deckPasses} of ${maxPasses})`
      );
      const topCard = state.stock[state.stock.length - 1];
      const cardEl = createCardElement(topCard, {
        zone: "stock",
        index: 0,
        cardIndex: state.stock.length - 1,
        interactive: false,
      });
      dom.stockPile.appendChild(cardEl);
    } else if (canRecycleStock()) {
      dom.stockPile.classList.remove("stock-exhausted");
      dom.stockPile.removeAttribute("title");
      dom.stockPile.setAttribute(
        "aria-label",
        state.unlimitedPasses
          ? "Recycle waste pile into stock (unlimited passes)"
          : `Recycle waste pile into stock (${passesLeft} ${passesLeft === 1 ? "pass" : "passes"} remaining)`
      );
      const icon = document.createElement("span");
      icon.className = "stock-empty-icon";
      icon.textContent = "\u21BB";
      const label = document.createElement("span");
      label.className = "stock-pass-label";
      label.textContent = state.unlimitedPasses ? "\u221E" : `${passesLeft} left`;
      dom.stockPile.appendChild(icon);
      dom.stockPile.appendChild(label);
    } else {
      dom.stockPile.classList.add("stock-exhausted");
      if (state.active) {
        dom.stockPile.setAttribute("title", "No passes left \u2014 click to start a new game");
        dom.stockPile.setAttribute("aria-label", "Stock pile exhausted: click to start a new game");
      } else {
        dom.stockPile.removeAttribute("title");
        dom.stockPile.setAttribute("aria-label", "Stock pile empty");
      }
      const icon = document.createElement("span");
      icon.className = "stock-empty-icon";
      icon.textContent = state.active ? "\u2715" : "";
      dom.stockPile.appendChild(icon);
    }

    // Render Waste
    const { cardHeight, faceDownStep, faceUpStep, wasteStep } = getCardOffsets();
    dom.wastePile.innerHTML = "";
    const visibleCount =
      state.waste.length === 0
        ? 0
        : Math.min(state.waste.length, Math.max(1, state.wasteVisibleCount));
    const startIdx = state.waste.length - visibleCount;
    for (let i = startIdx; i < state.waste.length; i++) {
      const card = state.waste[i];
      const isTop = i === state.waste.length - 1;
      const cardEl = createCardElement(card, {
        zone: "waste",
        index: 0,
        cardIndex: i,
        interactive: isTop,
      });
      cardEl.style.left = `${(i - startIdx) * wasteStep}px`;
      cardEl.style.zIndex = String(i - startIdx + 1);
      if (!isTop) {
        cardEl.style.cursor = "default";
      }
      dom.wastePile.appendChild(cardEl);
    }

    // Render Foundations
    dom.foundationPiles.forEach((pileEl, fIndex) => {
      pileEl.innerHTML = "";
      const pile = state.foundations[fIndex];
      pileEl.classList.toggle("has-cards", pile.length > 0);
      if (pile.length > 0) {
        const topCard = pile[pile.length - 1];
        const cardEl = createCardElement(topCard, {
          zone: "foundation",
          index: fIndex,
          cardIndex: pile.length - 1,
          interactive: true,
        });
        pileEl.appendChild(cardEl);
      }
    });

    // Render Tableau
    const stockRect = dealAnimActive ? dom.stockPile.getBoundingClientRect() : null;
    let dealSequence = 0;

    dom.tableauPiles.forEach((pileEl, colIndex) => {
      pileEl.innerHTML = "";
      const pile = state.tableau[colIndex];
      const pileRect = dealAnimActive ? pileEl.getBoundingClientRect() : null;
      let offsetY = 0;

      pile.forEach((card, cardIndex) => {
        const cardEl = createCardElement(card, {
          zone: "tableau",
          index: colIndex,
          cardIndex,
          interactive: card.faceUp,
        });
        cardEl.style.top = `${offsetY}px`;
        cardEl.style.zIndex = String(cardIndex + 1);

        if (dealAnimActive && stockRect && pileRect) {
          const dx = Math.round(stockRect.left - pileRect.left);
          const dy = Math.round(stockRect.top - (pileRect.top + offsetY));
          cardEl.classList.add("dealing");
          cardEl.style.setProperty("--deal-x", `${dx}px`);
          cardEl.style.setProperty("--deal-y", `${dy}px`);
          cardEl.style.setProperty("--deal-delay", `${dealSequence * 16}ms`);
          dealSequence += 1;
        }

        pileEl.appendChild(cardEl);
        offsetY += card.faceUp ? faceUpStep : faceDownStep;
      });

      const lastStep = pile.length > 0 ? (pile[pile.length - 1].faceUp ? faceUpStep : faceDownStep) : 0;
      pileEl.style.minHeight = `${Math.max(cardHeight, offsetY - lastStep + cardHeight)}px`;
    });

    popCardId = null;
    flipCardIds.clear();
  }

  // --- Pointer Drag & Click ---
  function handleCardPointerDown(event, meta, card) {
    if (event.button !== 0 || state.won || !state.active) return;
    event.preventDefault();
    stopAutoComplete();

    const cards = getCardsFromSource(meta);
    if (cards.length === 0) return;

    const cardEl = event.currentTarget;
    const rect = cardEl.getBoundingClientRect();

    dragState = {
      pointerId: event.pointerId,
      source: meta,
      card,
      cards,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      dragging: false,
      stackEl: null,
      sourceEls: [],
      currentTarget: null,
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerCancel);
  }

  function beginVisualDrag() {
    dragState.dragging = true;
    selected = null;

    const stackEl = document.createElement("div");
    stackEl.className = "drag-stack";
    const { faceUpStep } = getCardOffsets();

    dragState.cards.forEach((card, idx) => {
      const clone = createCardElement(card, {
        zone: dragState.source.zone,
        index: dragState.source.index,
        cardIndex: dragState.source.cardIndex + idx,
        interactive: false,
      });
      clone.classList.remove("selected", "pop-in");
      clone.style.top = `${idx * faceUpStep}px`;
      clone.style.zIndex = String(idx + 1);
      stackEl.appendChild(clone);
    });

    dom.dragLayer.innerHTML = "";
    dom.dragLayer.appendChild(stackEl);
    dragState.stackEl = stackEl;

    if (dragState.source.zone === "tableau") {
      const pileEl = dom.tableauPiles[dragState.source.index];
      pileEl.querySelectorAll(".card").forEach((el) => {
        if (Number(el.dataset.cardIndex) >= dragState.source.cardIndex) {
          el.classList.add("dragging-source");
          dragState.sourceEls.push(el);
        }
      });
    } else if (dragState.source.zone === "waste") {
      const el = dom.wastePile.querySelector(".card:last-child");
      if (el) {
        el.classList.add("dragging-source");
        dragState.sourceEls.push(el);
      }
    } else if (dragState.source.zone === "foundation") {
      const el = dom.foundationPiles[dragState.source.index].querySelector(".card:last-child");
      if (el) {
        el.classList.add("dragging-source");
        dragState.sourceEls.push(el);
      }
    }
  }

  function updateDragPosition(clientX, clientY) {
    const x = clientX - dragState.offsetX;
    const y = clientY - dragState.offsetY;
    dragState.stackEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;

    const cardRect = dragState.stackEl.firstElementChild.getBoundingClientRect();
    const best = findBestDropTarget(cardRect, dragState.source);

    clearDropTargetHighlights();
    dragState.currentTarget = best;
    if (best) {
      const pileEl =
        best.zone === "foundation"
          ? dom.foundationPiles[best.index]
          : dom.tableauPiles[best.index];
      pileEl.classList.add("drop-target");
    }
  }

  function rectOverlapArea(a, b) {
    const xOverlap = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
    const yOverlap = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    return xOverlap * yOverlap;
  }

  function findBestDropTarget(dragRect, source) {
    let bestTarget = null;
    let bestArea = 0;

    const candidates = [
      ...dom.foundationPiles.map((el, index) => ({ el, target: { zone: "foundation", index } })),
      ...dom.tableauPiles.map((el, index) => ({ el, target: { zone: "tableau", index } })),
    ];

    for (const { el, target } of candidates) {
      if (!canMove(source, target)) continue;
      const rect = el.getBoundingClientRect();
      const area = rectOverlapArea(dragRect, rect);
      if (area > bestArea) {
        bestArea = area;
        bestTarget = target;
      }
    }

    return bestTarget;
  }

  function clearDropTargetHighlights() {
    document.querySelectorAll(".pile.drop-target").forEach((el) => {
      el.classList.remove("drop-target");
    });
  }

  function cleanupDragListeners() {
    window.removeEventListener("pointermove", handlePointerMove);
    window.removeEventListener("pointerup", handlePointerUp);
    window.removeEventListener("pointercancel", handlePointerCancel);
  }

  function handlePointerMove(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    const dx = event.clientX - dragState.startX;
    const dy = event.clientY - dragState.startY;
    if (!dragState.dragging && Math.hypot(dx, dy) > 5) {
      beginVisualDrag();
    }
    if (dragState.dragging) {
      updateDragPosition(event.clientX, event.clientY);
    }
  }

  function handlePointerUp(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    cleanupDragListeners();

    const active = dragState;
    dragState = null;

    if (active.dragging) {
      clearDropTargetHighlights();
      dom.dragLayer.innerHTML = "";
      active.sourceEls.forEach((el) => el.classList.remove("dragging-source"));

      if (active.currentTarget) {
        executeMove(active.source, active.currentTarget);
      } else {
        render();
      }
      return;
    }

    handleCardClick(active.source, active.card);
  }

  function handlePointerCancel() {
    if (!dragState) return;
    cleanupDragListeners();
    clearDropTargetHighlights();
    dom.dragLayer.innerHTML = "";
    dragState.sourceEls.forEach((el) => el.classList.remove("dragging-source"));
    dragState = null;
  }

  function handleCardClick(source, card) {
    const now = Date.now();
    const isDoubleClick = lastClick.id === card.id && now - lastClick.time < 340;
    lastClick = { id: card.id, time: now };

    if (isDoubleClick) {
      if (tryAutoMoveToFoundation(source)) {
        return;
      }
    }

    if (selected) {
      const sameSelection =
        selected.zone === source.zone &&
        selected.index === source.index &&
        selected.cardIndex === source.cardIndex;

      if (sameSelection) {
        selected = null;
        render();
        return;
      }

      if (source.zone === "tableau" || source.zone === "foundation") {
        if (executeMove(selected, { zone: source.zone, index: source.index })) {
          return;
        }
      }
    }

    selected = source;
    render();
  }

  function handlePileClick(zone, index) {
    if (!selected || state.won || !state.active) return;
    if (executeMove(selected, { zone, index })) {
      return;
    }
    selected = null;
    render();
  }

  // --- Theme, Sound, Stats, & Fullscreen Controls ---
  function setCardBack(backId, persist = true) {
    document.body.dataset.cardBack = backId;
    dom.cardBackOptions.forEach((btn) => {
      const isSelected = btn.dataset.back === backId;
      btn.classList.toggle("active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
    if (persist) {
      prefs.cardBack = backId;
      savePrefs();
    }
  }

  function setFeltTheme(feltId, persist = true) {
    document.body.dataset.feltTheme = feltId;
    dom.feltOptions.forEach((btn) => {
      const isSelected = btn.dataset.felt === feltId;
      btn.classList.toggle("active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
    if (persist) {
      prefs.feltTheme = feltId;
      savePrefs();
    }
  }

  function updateSoundButton() {
    dom.soundBtn.textContent = prefs.soundEnabled ? "Sound: On" : "Sound: Off";
    dom.soundBtn.setAttribute("aria-pressed", String(prefs.soundEnabled));
  }

  function renderStatsModal() {
    const bucket =
      activeStatsTab === "unlimited"
        ? stats.unlimited
        : activeStatsTab === "draw3"
        ? stats.draw3
        : stats.draw1;
    const rate = bucket.played > 0 ? Math.round((bucket.won / bucket.played) * 100) : 0;

    dom.statsTabs.forEach((tab) => {
      const isActive = tab.dataset.statsTab === activeStatsTab;
      tab.classList.toggle("active", isActive);
      tab.setAttribute("aria-selected", String(isActive));
    });

    dom.statPlayed.textContent = String(bucket.played);
    dom.statWon.textContent = String(bucket.won);
    dom.statWinrate.textContent = `${rate}%`;
    dom.statBestScore.textContent = String(bucket.bestScore);
    dom.statBestTime.textContent = formatTime(bucket.bestTime);
    dom.statStreak.textContent = String(bucket.streak);
    dom.statBestStreak.textContent = String(bucket.bestStreak);
  }

  function isFullscreen() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function updateFullscreenButton() {
    if (!dom.fullscreenBtn) return;
    const active = isFullscreen();
    dom.fullscreenBtn.textContent = active ? "Exit Full Screen" : "Full Screen";
    dom.fullscreenBtn.setAttribute("aria-pressed", String(active));
  }

  function toggleFullscreen() {
    if (isFullscreen()) {
      const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
      if (exitFn) {
        Promise.resolve(exitFn.call(document)).catch(() => {});
      }
    } else {
      const root = document.documentElement;
      const reqFn = root.requestFullscreen || root.webkitRequestFullscreen;
      if (reqFn) {
        Promise.resolve(reqFn.call(root)).catch(() => {});
      }
    }
  }

  // --- Event Bindings ---
  dom.stockPile.addEventListener("click", () => drawFromStock());
  dom.stockPile.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      drawFromStock();
    }
  });

  dom.foundationPiles.forEach((pileEl, index) => {
    pileEl.addEventListener("click", (e) => {
      if (e.target === pileEl) {
        handlePileClick("foundation", index);
      }
    });
  });

  dom.tableauPiles.forEach((pileEl, index) => {
    pileEl.addEventListener("click", (e) => {
      if (e.target === pileEl) {
        handlePileClick("tableau", index);
      }
    });
  });

  // Menu popup (portaled to body backdrop so it always paints above cards on all browsers)
  function isMenuDrawerOpen() {
    return !dom.menuBackdrop.classList.contains("hidden");
  }

  function closeMenuDrawer() {
    if (!isMenuDrawerOpen()) return;
    dom.menuBackdrop.classList.add("hidden");
    dom.menuBackdrop.setAttribute("aria-hidden", "true");
    if (dom.menuDrawer.parentElement !== dom.controlsBar) {
      dom.controlsBar.insertBefore(dom.menuDrawer, dom.controlsBar.firstChild);
    }
    dom.menuToggleBtn.setAttribute("aria-expanded", "false");
  }

  function openMenuDrawer() {
    const rect = dom.menuToggleBtn.getBoundingClientRect();
    const topPx = Math.max(44, Math.min(Math.round(rect.bottom + 6), window.innerHeight - 160));
    dom.menuBackdrop.style.setProperty("--menu-top", `${topPx}px`);
    dom.menuBackdrop.appendChild(dom.menuDrawer);
    dom.menuBackdrop.classList.remove("hidden");
    dom.menuBackdrop.setAttribute("aria-hidden", "false");
    dom.menuToggleBtn.setAttribute("aria-expanded", "true");
  }

  dom.menuToggleBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (isMenuDrawerOpen()) {
      closeMenuDrawer();
    } else {
      openMenuDrawer();
    }
  });

  dom.menuBackdrop.addEventListener("click", (e) => {
    if (e.target === dom.menuBackdrop) {
      closeMenuDrawer();
    }
  });

  dom.menuDrawer.addEventListener("click", (e) => {
    if (e.target.closest("button")) {
      closeMenuDrawer();
    }
  });

  // Themes modal
  dom.themeBtn.addEventListener("click", () => dom.themeModal.classList.remove("hidden"));
  dom.closeThemeBtn.addEventListener("click", () => dom.themeModal.classList.add("hidden"));
  dom.themeModal.addEventListener("click", (e) => {
    if (e.target === dom.themeModal) dom.themeModal.classList.add("hidden");
  });
  dom.cardBackOptions.forEach((btn) => {
    btn.addEventListener("click", () => setCardBack(btn.dataset.back));
  });
  dom.feltOptions.forEach((btn) => {
    btn.addEventListener("click", () => setFeltTheme(btn.dataset.felt));
  });

  // Stats modal
  dom.statsBtn.addEventListener("click", () => {
    activeStatsTab = state.unlimitedPasses ? "unlimited" : state.drawMode === 3 ? "draw3" : "draw1";
    renderStatsModal();
    dom.statsModal.classList.remove("hidden");
  });
  dom.closeStatsBtn.addEventListener("click", () => dom.statsModal.classList.add("hidden"));
  dom.statsModal.addEventListener("click", (e) => {
    if (e.target === dom.statsModal) dom.statsModal.classList.add("hidden");
  });
  dom.statsTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activeStatsTab = tab.dataset.statsTab;
      renderStatsModal();
    });
  });
  dom.resetStatsBtn.addEventListener("click", () => {
    const label =
      activeStatsTab === "unlimited"
        ? "Unlimited Passes"
        : activeStatsTab === "draw3"
        ? "Draw 3"
        : "Draw 1";
    if (!window.confirm(`Reset all saved ${label} statistics?`)) return;
    stats[activeStatsTab] = defaultModeStats();
    saveStats();
    renderStatsModal();
  });

  // Sound toggle
  dom.soundBtn.addEventListener("click", () => {
    prefs.soundEnabled = !prefs.soundEnabled;
    savePrefs();
    updateSoundButton();
    if (prefs.soundEnabled) {
      sound.flip();
    }
  });

  // Fullscreen
  if (
    !document.documentElement.requestFullscreen &&
    !document.documentElement.webkitRequestFullscreen
  ) {
    dom.fullscreenBtn.classList.add("hidden");
  } else {
    dom.fullscreenBtn.addEventListener("click", toggleFullscreen);
    document.addEventListener("fullscreenchange", () => {
      updateFullscreenButton();
      render();
    });
    document.addEventListener("webkitfullscreenchange", () => {
      updateFullscreenButton();
      render();
    });
    updateFullscreenButton();
  }

  // New Deal modal
  dom.newGameBtn.addEventListener("click", () => openNewDealModal(state.active && !state.won));
  dom.playAgainBtn.addEventListener("click", () => {
    dom.winModal.classList.add("hidden");
    stopWinCelebration();
    openNewDealModal(false);
  });
  dom.cancelDealBtn.addEventListener("click", closeNewDealModal);
  dom.newDealModal.addEventListener("click", (e) => {
    if (e.target === dom.newDealModal && !dom.cancelDealBtn.classList.contains("hidden")) {
      closeNewDealModal();
    }
  });
  dom.unlimitedPassesCheckbox.addEventListener("change", updateDealModeDescriptions);
  dom.dealDraw1Btn.addEventListener("click", () => startNewGame(1, dom.unlimitedPassesCheckbox.checked));
  dom.dealDraw3Btn.addEventListener("click", () => startNewGame(3, dom.unlimitedPassesCheckbox.checked));

  // Deck Exhausted prompt modal
  dom.exhaustedCancelBtn.addEventListener("click", closeExhaustedModal);
  dom.exhaustedModal.addEventListener("click", (e) => {
    if (e.target === dom.exhaustedModal) closeExhaustedModal();
  });
  dom.exhaustedNewGameBtn.addEventListener("click", () => {
    closeExhaustedModal();
    openNewDealModal(true);
  });

  dom.undoBtn.addEventListener("click", undo);
  dom.hintBtn.addEventListener("click", showHint);
  dom.autoCompleteBtn.addEventListener("click", runAutoComplete);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (isMenuDrawerOpen()) {
        closeMenuDrawer();
        return;
      }
      if (!dom.exhaustedModal.classList.contains("hidden")) {
        closeExhaustedModal();
        return;
      }
      if (!dom.themeModal.classList.contains("hidden")) {
        dom.themeModal.classList.add("hidden");
        return;
      }
      if (!dom.statsModal.classList.contains("hidden")) {
        dom.statsModal.classList.add("hidden");
        return;
      }
      if (
        !dom.newDealModal.classList.contains("hidden") &&
        !dom.cancelDealBtn.classList.contains("hidden")
      ) {
        closeNewDealModal();
        return;
      }
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      undo();
    } else if (e.key.toLowerCase() === "h" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      showHint();
    } else if (e.code === "Space" && document.activeElement === document.body) {
      e.preventDefault();
      drawFromStock();
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 680 && !isCompactLandscape()) {
      closeMenuDrawer();
    }
    render();
  });
  window.addEventListener("orientationchange", () => {
    closeMenuDrawer();
    setTimeout(render, 120);
  });
  window.addEventListener("beforeunload", () => saveGameState());
  window.addEventListener("pagehide", () => saveGameState());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      stopTimer();
      saveGameState();
    } else if (state.active && state.started && !state.won) {
      startTimerInterval();
    }
  });

  // --- Initial Boot ---
  setCardBack(prefs.cardBack || "classic", false);
  setFeltTheme(prefs.feltTheme || "emerald", false);
  updateSoundButton();

  if (tryLoadSavedGame()) {
    render();
    scheduleAutoMoveAces(200);
  } else {
    render();
    openNewDealModal(false);
  }
})();
