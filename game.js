(() => {
  "use strict";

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

  const state = {
    stock: [],
    waste: [],
    foundations: [[], [], [], []],
    tableau: [[], [], [], [], [], [], []],
    score: 0,
    moves: 0,
    drawMode: 1,
    deckPasses: 1,
    elapsedSeconds: 0,
    started: false,
    won: false,
  };

  let history = [];
  let selected = null;
  let timerId = null;
  let autoCompleteId = null;
  let autoAceTimeoutId = null;
  let lastClick = { id: null, time: 0 };
  let dragState = null;

  const dom = {
    board: document.getElementById("board"),
    stockPile: document.getElementById("stock-pile"),
    wastePile: document.getElementById("waste-pile"),
    foundationPiles: Array.from(document.querySelectorAll(".foundation-pile")),
    tableauPiles: Array.from(document.querySelectorAll(".tableau-pile")),
    scoreValue: document.getElementById("score-value"),
    movesValue: document.getElementById("moves-value"),
    timeValue: document.getElementById("time-value"),
    cardBackBtn: document.getElementById("card-back-btn"),
    cardBackModal: document.getElementById("card-back-modal"),
    closeCardBackBtn: document.getElementById("close-card-back-btn"),
    cardBackOptions: Array.from(document.querySelectorAll(".card-back-option")),
    drawModeBtn: document.getElementById("draw-mode-btn"),
    fullscreenBtn: document.getElementById("fullscreen-btn"),
    undoBtn: document.getElementById("undo-btn"),
    hintBtn: document.getElementById("hint-btn"),
    autoCompleteBtn: document.getElementById("autocomplete-btn"),
    newGameBtn: document.getElementById("new-game-btn"),
    dragLayer: document.getElementById("drag-layer"),
    winModal: document.getElementById("win-modal"),
    winScore: document.getElementById("win-score"),
    winMoves: document.getElementById("win-moves"),
    winTime: document.getElementById("win-time"),
    playAgainBtn: document.getElementById("play-again-btn"),
  };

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

  function stopAutoComplete() {
    if (autoCompleteId !== null) {
      clearInterval(autoCompleteId);
      autoCompleteId = null;
    }
  }

  function stopAutoMoveAces() {
    if (autoAceTimeoutId !== null) {
      clearTimeout(autoAceTimeoutId);
      autoAceTimeoutId = null;
    }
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

  function moveOneExposedAce() {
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

    let ace;
    if (source.zone === "waste") {
      ace = state.waste.pop();
    } else {
      ace = state.tableau[source.index].pop();
      const sourcePile = state.tableau[source.index];
      if (sourcePile.length > 0 && !sourcePile[sourcePile.length - 1].faceUp) {
        sourcePile[sourcePile.length - 1].faceUp = true;
        state.score += 5;
      }
    }

    state.foundations[foundationIndex].push(ace);
    state.score += 10;

    if (selected && selected.zone === source.zone && selected.index === source.index) {
      selected = null;
    }

    checkWin();
    render();
    return true;
  }

  function scheduleAutoMoveAces(delay = 160) {
    stopAutoMoveAces();
    if (state.won || !findExposedAce()) return;
    autoAceTimeoutId = setTimeout(() => {
      autoAceTimeoutId = null;
      if (state.won) return;
      if (moveOneExposedAce()) {
        scheduleAutoMoveAces(160);
      }
    }, delay);
  }

  function ensureTimerStarted() {
    if (state.started || state.won) return;
    state.started = true;
    timerId = setInterval(() => {
      state.elapsedSeconds += 1;
      dom.timeValue.textContent = formatTime(state.elapsedSeconds);
    }, 1000);
  }

  function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function startNewGame() {
    stopTimer();
    stopAutoComplete();
    stopAutoMoveAces();
    selected = null;
    dragState = null;
    history = [];

    const deck = shuffle(createDeck());
    state.stock = [];
    state.waste = [];
    state.foundations = [[], [], [], []];
    state.tableau = [[], [], [], [], [], [], []];
    state.score = 0;
    state.moves = 0;
    state.deckPasses = 1;
    state.elapsedSeconds = 0;
    state.started = false;
    state.won = false;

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
    render();
    scheduleAutoMoveAces(220);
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

    ensureTimerStarted();
    pushHistory();

    let movedCards = [];
    if (source.zone === "waste") {
      movedCards = [state.waste.pop()];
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
    } else if (target.zone === "tableau") {
      state.tableau[target.index].push(...movedCards);
      if (source.zone === "waste") {
        state.score += 5;
      } else if (source.zone === "foundation") {
        state.score = Math.max(0, state.score - 15);
      }
    }

    if (source.zone === "tableau") {
      const sourcePile = state.tableau[source.index];
      if (sourcePile.length > 0 && !sourcePile[sourcePile.length - 1].faceUp) {
        sourcePile[sourcePile.length - 1].faceUp = true;
        state.score += 5;
      }
    }

    state.moves += 1;
    selected = null;
    checkWin();
    render();
    scheduleAutoMoveAces(160);
    return true;
  }

  function getMaxDeckPasses() {
    return state.drawMode === 3 ? 3 : 1;
  }

  function canRecycleStock() {
    return state.waste.length > 0 && state.deckPasses < getMaxDeckPasses();
  }

  function drawFromStock() {
    if (state.won) return;
    stopAutoComplete();
    selected = null;

    if (state.stock.length === 0) {
      if (!canRecycleStock()) return;
      ensureTimerStarted();
      pushHistory();
      while (state.waste.length > 0) {
        const card = state.waste.pop();
        card.faceUp = false;
        state.stock.push(card);
      }
      state.deckPasses += 1;
      state.moves += 1;
      render();
      return;
    }

    ensureTimerStarted();
    pushHistory();
    const count = Math.min(state.drawMode, state.stock.length);
    for (let i = 0; i < count; i++) {
      const card = state.stock.pop();
      card.faceUp = true;
      state.waste.push(card);
    }
    state.moves += 1;
    render();
    scheduleAutoMoveAces(160);
  }

  function undo() {
    if (history.length === 0) return;
    stopAutoComplete();
    stopAutoMoveAces();
    const prev = history.pop();
    state.stock = prev.stock;
    state.waste = prev.waste;
    state.foundations = prev.foundations;
    state.tableau = prev.tableau;
    state.score = prev.score;
    state.moves = prev.moves;
    state.deckPasses = prev.deckPasses;
    state.won = false;
    selected = null;
    dom.winModal.classList.add("hidden");
    render();
    scheduleAutoMoveAces(220);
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
    if (state.won) return false;
    if (state.stock.length > 0 || state.waste.length > 0) return false;
    return state.tableau.every((pile) => pile.every((card) => card.faceUp));
  }

  function runAutoComplete() {
    if (!isAutoCompleteAvailable() || autoCompleteId !== null) return;
    selected = null;
    autoCompleteId = setInterval(() => {
      let bestMove = null;
      for (let col = 0; col < 7; col++) {
        const pile = state.tableau[col];
        if (pile.length === 0) continue;
        const card = pile[pile.length - 1];
        for (let f = 0; f < 4; f++) {
          if (canMoveToFoundation([card], f)) {
            if (!bestMove || card.rank < bestMove.rank) {
              bestMove = {
                rank: card.rank,
                source: { zone: "tableau", index: col, cardIndex: pile.length - 1 },
                target: { zone: "foundation", index: f },
              };
            }
          }
        }
      }

      if (bestMove) {
        executeMove(bestMove.source, bestMove.target);
      } else {
        stopAutoComplete();
      }

      if (state.won) {
        stopAutoComplete();
      }
    }, 80);
  }

  function checkWin() {
    const totalFoundationCards = state.foundations.reduce((sum, pile) => sum + pile.length, 0);
    if (totalFoundationCards === 52) {
      state.won = true;
      stopTimer();
      stopAutoComplete();
      dom.winScore.textContent = String(state.score);
      dom.winMoves.textContent = String(state.moves);
      dom.winTime.textContent = formatTime(state.elapsedSeconds);
      dom.winModal.classList.remove("hidden");
    }
  }

  function findHint() {
    // 1. Move any top tableau card to foundation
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

    // 2. Move top waste card to foundation
    if (state.waste.length > 0) {
      const source = { zone: "waste", index: 0, cardIndex: state.waste.length - 1 };
      for (let f = 0; f < 4; f++) {
        if (canMove(source, { zone: "foundation", index: f })) {
          return { source, target: { zone: "foundation", index: f } };
        }
      }
    }

    // 3. Move a face-up tableau stack that reveals a face-down card or frees a column usefully
    for (let col = 0; col < 7; col++) {
      const pile = state.tableau[col];
      const firstFaceUp = pile.findIndex((c) => c.faceUp);
      if (firstFaceUp === -1) continue;
      const card = pile[firstFaceUp];
      const source = { zone: "tableau", index: col, cardIndex: firstFaceUp };

      for (let dest = 0; dest < 7; dest++) {
        if (dest === col) continue;
        // Skip moving a King from the base of a column to another empty column
        if (firstFaceUp === 0 && card.rank === 13 && state.tableau[dest].length === 0) {
          continue;
        }
        if (canMove(source, { zone: "tableau", index: dest })) {
          return { source, target: { zone: "tableau", index: dest } };
        }
      }
    }

    // 4. Move top waste card to tableau
    if (state.waste.length > 0) {
      const source = { zone: "waste", index: 0, cardIndex: state.waste.length - 1 };
      for (let dest = 0; dest < 7; dest++) {
        if (canMove(source, { zone: "tableau", index: dest })) {
          return { source, target: { zone: "tableau", index: dest } };
        }
      }
    }

    // 5. Draw or recycle stock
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

  function createCardElement(card, meta) {
    const el = document.createElement("div");
    el.className = `card ${card.faceUp ? `face-up ${card.color}` : "face-down"}`;
    el.dataset.cardId = card.id;
    el.dataset.zone = meta.zone;
    el.dataset.index = String(meta.index);
    el.dataset.cardIndex = String(meta.cardIndex);

    if (card.faceUp) {
      const rankLabel = RANK_LABELS[card.rank];
      el.setAttribute("aria-label", `${rankLabel} of ${card.suit}`);
      el.innerHTML = `
        <div class="card-corner top">
          <span class="card-rank">${rankLabel}</span>
          <span class="card-suit-small">${card.symbol}</span>
        </div>
        <div class="card-center" aria-hidden="true">${card.symbol}</div>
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

  function getCardOffsets() {
    const cardWidth = dom.stockPile.getBoundingClientRect().width || 100;
    return {
      cardWidth,
      cardHeight: Math.round(cardWidth * 1.4),
      faceDownStep: Math.max(8, Math.round(cardWidth * 0.14)),
      faceUpStep: Math.max(18, Math.round(cardWidth * 0.25)),
      wasteStep: Math.max(14, Math.round(cardWidth * 0.22)),
    };
  }

  function render() {
    dom.scoreValue.textContent = String(state.score);
    dom.movesValue.textContent = String(state.moves);
    dom.timeValue.textContent = formatTime(state.elapsedSeconds);
    dom.drawModeBtn.textContent = `Draw ${state.drawMode}`;
    dom.undoBtn.disabled = history.length === 0;
    dom.autoCompleteBtn.classList.toggle("hidden", !isAutoCompleteAvailable());

    // Render Stock
    dom.stockPile.innerHTML = "";
    const maxPasses = getMaxDeckPasses();
    const passesLeft = maxPasses - state.deckPasses;
    if (state.stock.length > 0) {
      dom.stockPile.classList.remove("stock-exhausted");
      dom.stockPile.setAttribute(
        "aria-label",
        `Stock pile: ${state.stock.length} cards remaining (pass ${state.deckPasses} of ${maxPasses})`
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
      dom.stockPile.setAttribute(
        "aria-label",
        `Recycle waste pile into stock (${passesLeft} ${passesLeft === 1 ? "pass" : "passes"} remaining)`
      );
      const icon = document.createElement("span");
      icon.className = "stock-empty-icon";
      icon.textContent = "\u21BB";
      const label = document.createElement("span");
      label.className = "stock-pass-label";
      label.textContent = `${passesLeft} left`;
      dom.stockPile.appendChild(icon);
      dom.stockPile.appendChild(label);
    } else {
      dom.stockPile.classList.add("stock-exhausted");
      dom.stockPile.setAttribute("aria-label", "Stock pile empty: no passes remaining");
      const icon = document.createElement("span");
      icon.className = "stock-empty-icon";
      icon.textContent = "\u2715";
      dom.stockPile.appendChild(icon);
    }

    // Render Waste
    const { cardHeight, faceDownStep, faceUpStep, wasteStep } = getCardOffsets();
    dom.wastePile.innerHTML = "";
    const visibleCount = state.drawMode === 3 ? Math.min(3, state.waste.length) : Math.min(1, state.waste.length);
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
    dom.tableauPiles.forEach((pileEl, colIndex) => {
      pileEl.innerHTML = "";
      const pile = state.tableau[colIndex];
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
        pileEl.appendChild(cardEl);
        offsetY += card.faceUp ? faceUpStep : faceDownStep;
      });

      const lastStep = pile.length > 0 ? (pile[pile.length - 1].faceUp ? faceUpStep : faceDownStep) : 0;
      pileEl.style.minHeight = `${Math.max(cardHeight, offsetY - lastStep + cardHeight)}px`;
    });
  }

  function handleCardPointerDown(event, meta, card) {
    if (event.button !== 0 || state.won) return;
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
      clone.classList.remove("selected");
      clone.style.top = `${idx * faceUpStep}px`;
      clone.style.zIndex = String(idx + 1);
      stackEl.appendChild(clone);
    });

    dom.dragLayer.innerHTML = "";
    dom.dragLayer.appendChild(stackEl);
    dragState.stackEl = stackEl;

    // Dim original source cards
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
    if (!selected || state.won) return;
    if (executeMove(selected, { zone, index })) {
      return;
    }
    selected = null;
    render();
  }

  // Event bindings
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

  function setCardBack(backId) {
    document.body.dataset.cardBack = backId;
    dom.cardBackOptions.forEach((btn) => {
      const isSelected = btn.dataset.back === backId;
      btn.classList.toggle("active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
  }

  function openCardBackModal() {
    dom.cardBackModal.classList.remove("hidden");
  }

  function closeCardBackModal() {
    dom.cardBackModal.classList.add("hidden");
  }

  dom.cardBackBtn.addEventListener("click", openCardBackModal);
  dom.closeCardBackBtn.addEventListener("click", closeCardBackModal);
  dom.cardBackModal.addEventListener("click", (e) => {
    if (e.target === dom.cardBackModal) {
      closeCardBackModal();
    }
  });
  dom.cardBackOptions.forEach((btn) => {
    btn.addEventListener("click", () => {
      setCardBack(btn.dataset.back);
      closeCardBackModal();
    });
  });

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

  dom.newGameBtn.addEventListener("click", startNewGame);
  dom.playAgainBtn.addEventListener("click", startNewGame);
  dom.undoBtn.addEventListener("click", undo);
  dom.hintBtn.addEventListener("click", showHint);
  dom.autoCompleteBtn.addEventListener("click", runAutoComplete);

  dom.drawModeBtn.addEventListener("click", () => {
    state.drawMode = state.drawMode === 1 ? 3 : 1;
    startNewGame();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !dom.cardBackModal.classList.contains("hidden")) {
      closeCardBackModal();
      return;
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

  window.addEventListener("resize", () => render());

  setCardBack("classic");
  startNewGame();
})();
