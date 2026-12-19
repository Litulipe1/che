(function () {
  const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const STORAGE_KEY = "chessanalyzer_settings_v1";
  const SVG_NS = "http://www.w3.org/2000/svg";

  const QUALITY_META = {
    best: { key: "best", label: "Terbaik", symbol: "", color: "#4CAF50", cls: "q-best", icon: "best" },
    good: { key: "good", label: "Bagus", symbol: "", color: "#26A69A", cls: "q-good", icon: "good" },
    inacc: { key: "inacc", label: "Kurang Tepat", symbol: "?!", color: "#FBC02D", cls: "q-inacc", icon: "" },
    mistake: { key: "mistake", label: "Kesalahan", symbol: "?", color: "#FB8C00", cls: "q-mistake", icon: "" },
    blunder: { key: "blunder", label: "Blunder", symbol: "??", color: "#E53935", cls: "q-blunder", icon: "" }
  };

  const els = {
    turnIndicator: document.getElementById("turnIndicator"),
    turnText: document.getElementById("turnText"),
    gameStatusBadge: document.getElementById("gameStatusBadge"),
    engineStatusBadge: document.getElementById("engineStatusBadge"),
    errorBanner: document.getElementById("errorBanner"),
    errorBannerText: document.getElementById("errorBannerText"),
    btnDismissError: document.getElementById("btnDismissError"),
    evalFillWhite: document.getElementById("evalFillWhite"),
    evalScoreText: document.getElementById("evalScoreText"),
    boardWrapper: document.getElementById("boardWrapper"),
    board: document.getElementById("board"),
    arrowLayer: document.getElementById("arrowLayer"),
    badgeLayer: document.getElementById("badgeLayer"),
    suggestionEval: document.getElementById("suggestionEval"),
    suggestionText: document.getElementById("suggestionText"),
    suggestionPv: document.getElementById("suggestionPv"),
    btnPlayBest: document.getElementById("btnPlayBest"),
    feedbackCard: document.getElementById("feedbackCard"),
    feedbackBadge: document.getElementById("feedbackBadge"),
    feedbackMoveText: document.getElementById("feedbackMoveText"),
    feedbackEvalDelta: document.getElementById("feedbackEvalDelta"),
    feedbackBetter: document.getElementById("feedbackBetter"),
    btnRetryMove: document.getElementById("btnRetryMove"),
    candidatesList: document.getElementById("candidatesList"),
    historyStrip: document.getElementById("historyStrip"),
    btnUndo: document.getElementById("btnUndo"),
    btnRedo: document.getElementById("btnRedo"),
    btnFlip: document.getElementById("btnFlip"),
    btnReset: document.getElementById("btnReset"),
    btnToggleEditor: document.getElementById("btnToggleEditor"),
    btnCopyFen: document.getElementById("btnCopyFen"),
    btnOpenFenModal: document.getElementById("btnOpenFenModal"),
    btnTogglePause: document.getElementById("btnTogglePause"),
    editorPanel: document.getElementById("editorPanel"),
    editorPalette: document.getElementById("editorPalette"),
    editorTurnWhite: document.getElementById("editorTurnWhite"),
    editorTurnBlack: document.getElementById("editorTurnBlack"),
    castleK: document.getElementById("castleK"),
    castleQ: document.getElementById("castleQ"),
    castlek: document.getElementById("castlek"),
    castleq: document.getElementById("castleq"),
    editorError: document.getElementById("editorError"),
    btnEditorClear: document.getElementById("btnEditorClear"),
    btnEditorStart: document.getElementById("btnEditorStart"),
    btnEditorCancel: document.getElementById("btnEditorCancel"),
    btnEditorDone: document.getElementById("btnEditorDone"),
    depthSlider: document.getElementById("depthSlider"),
    depthValue: document.getElementById("depthValue"),
    multiPv1: document.getElementById("multiPv1"),
    multiPv3: document.getElementById("multiPv3"),
    suggestAll: document.getElementById("suggestAll"),
    suggestWhite: document.getElementById("suggestWhite"),
    suggestBlack: document.getElementById("suggestBlack"),
    toggleArrows: document.getElementById("toggleArrows"),
    toggleQuality: document.getElementById("toggleQuality"),
    fenModal: document.getElementById("fenModal"),
    fenInput: document.getElementById("fenInput"),
    fenError: document.getElementById("fenError"),
    btnFenCancel: document.getElementById("btnFenCancel"),
    btnFenApply: document.getElementById("btnFenApply"),
    promotionModal: document.getElementById("promotionModal"),
    promotionChoices: document.getElementById("promotionChoices"),
    btnPromoCancel: document.getElementById("btnPromoCancel"),
    toast: document.getElementById("toast")
  };

  function showError(message) {
    els.errorBannerText.textContent = message;
    els.errorBanner.classList.remove("hidden");
    setEngineBadge("Error", "error");
  }

  function hideError() {
    els.errorBanner.classList.add("hidden");
  }

  let toastTimer = null;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.remove("hidden");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.add("hidden");
    }, 2200);
  }

  function setEngineBadge(text, mode) {
    els.engineStatusBadge.textContent = text;
    els.engineStatusBadge.classList.remove("is-paused", "is-error");
    if (mode === "paused") els.engineStatusBadge.classList.add("is-paused");
    if (mode === "error") els.engineStatusBadge.classList.add("is-error");
  }

  if (typeof Chess !== "function") {
    showError("Library chess.js gagal dimuat dari ./vendor/chess.js. Jalankan melalui workflow GitHub Pages atau pastikan file vendor tersedia.");
    return;
  }

  const defaultSettings = {
    depth: 10,
    multiPv: 3,
    suggestFor: "all",
    showArrows: true,
    showQuality: true
  };

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return Object.assign({}, defaultSettings);
      const parsed = JSON.parse(raw);
      return {
        depth: Math.max(8, Math.min(18, parseInt(parsed.depth, 10) || 10)),
        multiPv: parsed.multiPv === 1 ? 1 : 3,
        suggestFor: parsed.suggestFor === "w" || parsed.suggestFor === "b" ? parsed.suggestFor : "all",
        showArrows: parsed.showArrows !== false,
        showQuality: parsed.showQuality !== false
      };
    } catch (err) {
      console.warn("Gagal membaca localStorage:", err);
      return Object.assign({}, defaultSettings);
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.settings));
    } catch (err) {
      console.warn("Gagal menyimpan localStorage:", err);
    }
  }

  const state = {
    game: new Chess(START_FEN),
    baseFen: START_FEN,
    moveHistory: [],
    currentPly: 0,
    flipped: false,
    paused: false,
    selectedSquare: null,
    legalTargets: [],
    pendingPromotion: null,
    settings: loadSettings(),
    editorMode: false,
    editorBoard: {},
    editorTool: { kind: "piece", color: "w", type: "p" },
    editorTurn: "w",
    currentEvalWhite: { scoreType: "cp", scoreValue: 0, winWhite: 50, isCheckmate: false, winner: null },
    currentLines: [],
    activeSearchId: 0,
    activeMainFen: START_FEN,
    drag: null
  };

  const squareEls = new Map();
  let uiRenderTimer = null;
  let pendingBadgeText = null;

  function clearPendingUiRender() {
    if (uiRenderTimer) {
      clearTimeout(uiRenderTimer);
      uiRenderTimer = null;
    }
    pendingBadgeText = null;
  }

  function flushAnalysisUi() {
    clearPendingUiRender();
    renderEvalBar();
    renderSuggestion();
    renderCandidates();
    renderOverlaySvg();
  }

  function scheduleAnalysisUi(badgeText, immediate) {
    if (immediate) {
      clearPendingUiRender();
      if (badgeText) setEngineBadge(badgeText, "normal");
      renderEvalBar();
      renderSuggestion();
      renderCandidates();
      renderOverlaySvg();
      return;
    }
    if (badgeText) pendingBadgeText = badgeText;
    if (uiRenderTimer) return;
    uiRenderTimer = setTimeout(() => {
      uiRenderTimer = null;
      if (pendingBadgeText) {
        setEngineBadge(pendingBadgeText, "normal");
        pendingBadgeText = null;
      }
      renderEvalBar();
      renderSuggestion();
      renderCandidates();
      renderOverlaySvg();
    }, 90);
  }

  const engine = new ChessEngine({
    onState: handleEngineState,
    onUpdate: handleEngineUpdate,
    onComplete: handleEngineComplete,
    onError: (msg) => {
      clearPendingUiRender();
      showError(msg);
      renderSuggestion();
    }
  });

  function squareToCoords(square, flipped) {
    const file = square.charCodeAt(0) - 97;
    const rank = parseInt(square[1], 10) - 1;
    const col = flipped ? 7 - file : file;
    const row = flipped ? rank : 7 - rank;
    return { col: col, row: row };
  }

  function coordsToSquare(col, row, flipped) {
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    const file = flipped ? 7 - col : col;
    const rank = flipped ? row : 7 - row;
    return String.fromCharCode(97 + file) + String(rank + 1);
  }

  function classifyMove(record, beforeEval, afterEval, gameState) {
    if (gameState.isCheckmate) {
      return { meta: QUALITY_META.best, winLoss: 0 };
    }

    const moverSign = record.moverColor === "w" ? 1 : -1;
    const beforeMate = beforeEval.scoreType === "mate" ? beforeEval.scoreValue * moverSign : null;
    const afterMate = afterEval.scoreType === "mate" ? afterEval.scoreValue * moverSign : null;

    const winBeforeMover = record.moverColor === "w" ? beforeEval.winWhite : 100 - beforeEval.winWhite;
    const winAfterMover = record.moverColor === "w" ? afterEval.winWhite : 100 - afterEval.winWhite;
    const winLoss = Math.max(0, winBeforeMover - winAfterMover);

    if (beforeMate !== null && beforeMate > 0) {
      if (afterMate !== null && afterMate > 0) {
        if (beforeEval.bestMoveUci && record.uci === beforeEval.bestMoveUci) {
          return { meta: QUALITY_META.best, winLoss: 0 };
        }
        const slowerBy = afterMate - beforeMate;
        if (slowerBy <= 2) {
          return { meta: QUALITY_META.good, winLoss: winLoss };
        }
        return { meta: QUALITY_META.inacc, winLoss: winLoss };
      }
      if (afterMate !== null && afterMate < 0) {
        return { meta: QUALITY_META.blunder, winLoss: Math.max(winLoss, 50) };
      }
      if (winAfterMover < 45) {
        return { meta: QUALITY_META.blunder, winLoss: winLoss };
      }
    }

    if (beforeMate === null && winBeforeMover > 15 && afterMate !== null && afterMate < 0) {
      return { meta: QUALITY_META.blunder, winLoss: Math.max(winLoss, 40) };
    }

    if (beforeMate !== null && beforeMate < 0) {
      if (beforeEval.bestMoveUci && record.uci === beforeEval.bestMoveUci) {
        return { meta: QUALITY_META.best, winLoss: 0 };
      }
      if (afterMate !== null && afterMate < 0) {
        const beforeDist = Math.abs(beforeMate);
        const afterDist = Math.abs(afterMate);
        if (afterDist >= beforeDist) {
          return { meta: QUALITY_META.good, winLoss: 0 };
        }
        if (beforeDist - afterDist >= 2) {
          return { meta: QUALITY_META.mistake, winLoss: winLoss };
        }
        return { meta: QUALITY_META.inacc, winLoss: winLoss };
      }
    }

    if (beforeEval.bestMoveUci && record.uci === beforeEval.bestMoveUci) {
      return { meta: QUALITY_META.best, winLoss: 0 };
    }

    if (winLoss <= 2.0) return { meta: QUALITY_META.best, winLoss: winLoss };
    if (winLoss <= 8.0) return { meta: QUALITY_META.good, winLoss: winLoss };
    if (winLoss <= 15.0) return { meta: QUALITY_META.inacc, winLoss: winLoss };
    if (winLoss <= 25.0) return { meta: QUALITY_META.mistake, winLoss: winLoss };
    return { meta: QUALITY_META.blunder, winLoss: winLoss };
  }

  function applyRatingToRecord(record, beforeEval, afterEval, gameState) {
    if (!record || !beforeEval || !afterEval) return;
    const outcome = classifyMove(record, beforeEval, afterEval, gameState);
    record.evalBeforeWhite = {
      scoreType: beforeEval.scoreType,
      scoreValue: beforeEval.scoreValue,
      winWhite: beforeEval.winWhite
    };
    record.evalAfterWhite = {
      scoreType: afterEval.scoreType,
      scoreValue: afterEval.scoreValue,
      winWhite: afterEval.winWhite,
      isCheckmate: Boolean(gameState.isCheckmate),
      winner: gameState.winner || null
    };
    record.bestBeforeUci = beforeEval.bestMoveUci || null;
    record.bestBeforeSan = beforeEval.bestMoveSan || null;
    record.label = outcome.meta.label;
    record.qualityKey = outcome.meta.key;
    record.symbol = outcome.meta.symbol;
    record.winLoss = outcome.winLoss;
    record.ratingStatus = "done";

    if (state.currentPly > 0 && state.moveHistory[state.currentPly - 1] === record) {
      renderFeedbackCard();
      renderOverlaySvg();
    }
    renderHistoryStrip();
  }

  function handleEngineState(engineState, extra) {
    if (engine.failed) return;
    if (engineState === "init") {
      setEngineBadge("Menyiapkan engine", "normal");
      return;
    }
    if (engineState === "ready") {
      setEngineBadge(state.paused ? "Jeda" : "Siap", state.paused ? "paused" : "normal");
      return;
    }
    if (engineState === "searching") {
      if (extra.searchId !== state.activeSearchId) return;
      if (extra.purpose === "post-eval") {
        setEngineBadge("Menilai langkah...", "normal");
      } else {
        setEngineBadge("Menganalisis D0/" + extra.targetDepth, "normal");
      }
    }
  }

  function handleEngineUpdate(payload) {
    if (payload.searchId !== state.activeSearchId) return;
    if (payload.purpose === "post-eval") return;
    if (payload.fen !== state.activeMainFen) return;

    const top = payload.lines[0];
    if (!top) return;

    state.currentEvalWhite = {
      scoreType: top.scoreType,
      scoreValue: top.scoreValue,
      winWhite: top.winWhite,
      isCheckmate: false,
      winner: null
    };
    state.currentLines = payload.lines;

    if (payload.meta && payload.meta.record && payload.meta.beforeEval && payload.depth >= 6) {
      applyRatingToRecord(payload.meta.record, payload.meta.beforeEval, top, {
        isCheckmate: false,
        winner: null
      });
    }

    const badge = "Menganalisis D" + payload.depth + "/" + payload.targetDepth;
    scheduleAnalysisUi(badge, payload.depth <= 3);
  }

  function handleEngineComplete(payload) {
    if (payload.searchId !== state.activeSearchId) return;

    if (payload.purpose === "post-eval") {
      const meta = payload.meta || {};
      const beforeEval = payload.lines[0]
        ? {
            depth: payload.depth,
            scoreType: payload.lines[0].scoreType,
            scoreValue: payload.lines[0].scoreValue,
            winWhite: payload.lines[0].winWhite,
            bestMoveUci: payload.lines[0].firstMove.uci,
            bestMoveSan: payload.lines[0].firstMove.san
          }
        : null;

      if (beforeEval && meta.record && meta.afterEval) {
        applyRatingToRecord(meta.record, beforeEval, meta.afterEval, {
          isCheckmate: false,
          winner: null
        });
      }

      if (meta.afterTerminal) {
        renderTerminalEngineStatus();
      } else if (state.paused || state.editorMode) {
        setEngineBadge("Jeda", "paused");
      } else {
        setEngineBadge("Siap D" + (meta.mainDepth || state.settings.depth), "normal");
      }
      return;
    }

    if (payload.fen !== state.activeMainFen) return;

    const top = payload.lines[0] || null;
    if (top) {
      state.currentEvalWhite = {
        scoreType: top.scoreType,
        scoreValue: top.scoreValue,
        winWhite: top.winWhite,
        isCheckmate: false,
        winner: null
      };
      state.currentLines = payload.lines;

      if (payload.meta && payload.meta.record && payload.meta.beforeEval) {
        applyRatingToRecord(payload.meta.record, payload.meta.beforeEval, top, {
          isCheckmate: false,
          winner: null
        });
      }
    }

    flushAnalysisUi();

    const meta = payload.meta || {};
    if (
      top &&
      meta.needsPostEval &&
      meta.record &&
      state.settings.showQuality &&
      !state.paused &&
      !state.editorMode &&
      state.currentPly > 0 &&
      state.moveHistory[state.currentPly - 1] === meta.record
    ) {
      const freshBefore = engine.getCached(meta.record.fenBefore);
      if (freshBefore && freshBefore.depth >= 6) {
        applyRatingToRecord(meta.record, freshBefore, top, {
          isCheckmate: false,
          winner: null
        });
        setEngineBadge("Siap D" + payload.depth, "normal");
        return;
      }

      state.activeSearchId = engine.analyze({
        fen: meta.record.fenBefore,
        depth: 8,
        multiPv: 1,
        purpose: "post-eval",
        meta: {
          record: meta.record,
          afterEval: top,
          mainDepth: payload.depth,
          afterTerminal: false
        }
      });
      setEngineBadge("Menilai langkah...", "normal");
      return;
    }

    setEngineBadge("Siap D" + payload.depth, "normal");
  }

  function renderTerminalEngineStatus() {
    clearPendingUiRender();
    if (state.game.in_checkmate()) {
      const winner = state.game.turn() === "w" ? "b" : "w";
      state.currentEvalWhite = {
        scoreType: "mate",
        scoreValue: 0,
        winWhite: winner === "w" ? 100 : 0,
        isCheckmate: true,
        winner: winner
      };
      setEngineBadge("Selesai (Skakmat)", "normal");
    } else if (state.game.in_stalemate()) {
      state.currentEvalWhite = { scoreType: "cp", scoreValue: 0, winWhite: 50, isCheckmate: false, winner: null };
      setEngineBadge("Selesai (Stalemate)", "normal");
    } else {
      state.currentEvalWhite = { scoreType: "cp", scoreValue: 0, winWhite: 50, isCheckmate: false, winner: null };
      setEngineBadge("Selesai (Remis)", "normal");
    }
    state.currentLines = [];
    renderEvalBar();
    renderSuggestion();
    renderCandidates();
    renderOverlaySvg();
  }

  function shouldShowSuggestionForTurn() {
    if (state.editorMode) return false;
    if (state.game.game_over()) return false;
    if (state.settings.suggestFor === "all") return true;
    return state.settings.suggestFor === state.game.turn();
  }

  function shouldShowFeedbackForRecord(record) {
    if (!record || !state.settings.showQuality || state.editorMode) return false;
    if (state.settings.suggestFor === "all") return true;
    return record.moverColor === state.settings.suggestFor;
  }

  function startPositionAnalysis(opts) {
    const options = opts || {};
    const fen = state.game.fen();
    clearPendingUiRender();
    state.activeMainFen = fen;
    state.currentLines = [];

    if (state.editorMode) {
      engine.cancel();
      setEngineBadge("Mode Editor", "paused");
      renderSuggestion();
      renderCandidates();
      renderOverlaySvg();
      return;
    }

    if (state.game.game_over()) {
      const isMate = state.game.in_checkmate();
      const record = options.newMoveRecord || null;
      if (record) {
        if (isMate) {
          applyRatingToRecord(
            record,
            { scoreType: "cp", scoreValue: 0, winWhite: 50, bestMoveUci: record.uci, bestMoveSan: record.san },
            { scoreType: "mate", scoreValue: 0, winWhite: record.moverColor === "w" ? 100 : 0 },
            { isCheckmate: true, winner: record.moverColor }
          );
          engine.cancel();
          renderTerminalEngineStatus();
          return;
        }

        const cachedBefore = engine.getCached(record.fenBefore);
        if (cachedBefore && cachedBefore.depth >= 6) {
          applyRatingToRecord(
            record,
            cachedBefore,
            { scoreType: "cp", scoreValue: 0, winWhite: 50 },
            { isCheckmate: false, winner: null }
          );
          engine.cancel();
          renderTerminalEngineStatus();
          return;
        }

        if (state.settings.showQuality && !state.paused && !engine.failed) {
          record.ratingStatus = "pending";
          renderFeedbackCard();
          state.activeSearchId = engine.analyze({
            fen: record.fenBefore,
            depth: 8,
            multiPv: 1,
            purpose: "post-eval",
            meta: {
              record: record,
              afterEval: { scoreType: "cp", scoreValue: 0, winWhite: 50 },
              afterTerminal: true
            }
          });
          setEngineBadge("Menilai langkah...", "normal");
          return;
        }
      }

      engine.cancel();
      renderTerminalEngineStatus();
      return;
    }

    if (state.paused) {
      engine.cancel();
      setEngineBadge("Jeda", "paused");
      renderSuggestion();
      renderCandidates();
      renderOverlaySvg();
      return;
    }

    if (engine.failed) {
      setEngineBadge("Error", "error");
      renderSuggestion();
      return;
    }

    const cachedCurrent = engine.getCached(fen);
    if (cachedCurrent && cachedCurrent.lines && cachedCurrent.lines.length > 0) {
      state.currentEvalWhite = {
        scoreType: cachedCurrent.scoreType,
        scoreValue: cachedCurrent.scoreValue,
        winWhite: cachedCurrent.winWhite,
        isCheckmate: false,
        winner: null
      };
      if (cachedCurrent.multiPv >= state.settings.multiPv) {
        state.currentLines = cachedCurrent.lines.slice(0, state.settings.multiPv);
      }
    }

    const record = options.newMoveRecord || null;
    if (record && state.settings.showQuality) {
      const cachedBefore = engine.getCached(record.fenBefore);
      if (cachedBefore && cachedBefore.depth >= 6) {
        if (cachedCurrent && cachedCurrent.depth >= 6) {
          applyRatingToRecord(record, cachedBefore, cachedCurrent, {
            isCheckmate: false,
            winner: null
          });
        } else {
          record.ratingStatus = "pending";
          renderFeedbackCard();
        }
        state.activeSearchId = engine.analyze({
          fen: fen,
          depth: state.settings.depth,
          multiPv: state.settings.multiPv,
          purpose: "main",
          meta: {
            record: record,
            beforeEval: cachedBefore,
            needsPostEval: false
          }
        });
      } else {
        record.ratingStatus = "pending";
        renderFeedbackCard();
        state.activeSearchId = engine.analyze({
          fen: fen,
          depth: state.settings.depth,
          multiPv: state.settings.multiPv,
          purpose: "main",
          meta: {
            record: record,
            beforeEval: null,
            needsPostEval: true
          }
        });
      }
    } else {
      state.activeSearchId = engine.analyze({
        fen: fen,
        depth: state.settings.depth,
        multiPv: state.settings.multiPv,
        purpose: "main",
        meta: null
      });
    }

    if (engine.ready) {
      setEngineBadge("Menganalisis D0/" + state.settings.depth, "normal");
    }
    renderEvalBar();
    renderSuggestion();
    renderCandidates();
    renderOverlaySvg();
  }

  function rebuildBoardDom() {
    els.board.innerHTML = "";
    squareEls.clear();

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const sq = coordsToSquare(col, row, state.flipped);
        const isLight = (row + col) % 2 === 0;
        const cell = document.createElement("div");
        cell.className = "square " + (isLight ? "light" : "dark");
        cell.dataset.square = sq;
        cell.setAttribute("role", "gridcell");

        if (col === 0) {
          const rankLabel = document.createElement("span");
          rankLabel.className = "coord-rank";
          rankLabel.textContent = sq[1];
          cell.appendChild(rankLabel);
        }
        if (row === 7) {
          const fileLabel = document.createElement("span");
          fileLabel.className = "coord-file";
          fileLabel.textContent = sq[0];
          cell.appendChild(fileLabel);
        }

        const pieceContainer = document.createElement("div");
        pieceContainer.className = "piece";
        cell.appendChild(pieceContainer);

        els.board.appendChild(cell);
        squareEls.set(sq, cell);
      }
    }
  }

  function findKingSquare(color) {
    const board = state.game.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (piece && piece.type === "k" && piece.color === color) {
          return String.fromCharCode(97 + c) + String(8 - r);
        }
      }
    }
    return null;
  }

  function renderBoard() {
    const lastMove = state.currentPly > 0 ? state.moveHistory[state.currentPly - 1] : null;
    const checkKingSq = !state.editorMode && state.game.in_check() ? findKingSquare(state.game.turn()) : null;
    const legalMap = new Map();
    if (!state.editorMode && state.selectedSquare) {
      for (let i = 0; i < state.legalTargets.length; i++) {
        legalMap.set(state.legalTargets[i].to, state.legalTargets[i]);
      }
    }

    squareEls.forEach((cell, sq) => {
      cell.classList.remove("last-from", "last-to", "selected", "in-check", "legal-empty", "legal-capture", "drag-source");

      let piece = null;
      if (state.editorMode) {
        piece = state.editorBoard[sq] || null;
      } else {
        piece = state.game.get(sq);
        if (lastMove && lastMove.from === sq) cell.classList.add("last-from");
        if (lastMove && lastMove.to === sq) cell.classList.add("last-to");
        if (state.selectedSquare === sq) cell.classList.add("selected");
        if (checkKingSq === sq) cell.classList.add("in-check");
        const legal = legalMap.get(sq);
        if (legal) {
          if (piece || (legal.flags && legal.flags.indexOf("e") !== -1)) {
            cell.classList.add("legal-capture");
          } else {
            cell.classList.add("legal-empty");
          }
        }
      }

      const container = cell.querySelector(".piece");
      const key = piece ? piece.color + piece.type : "";
      if (container.dataset.piece !== key) {
        container.dataset.piece = key;
        container.innerHTML = piece ? ChessPieces.svg(piece.color, piece.type) : "";
      }
    });

    if (state.drag && state.drag.moved && state.drag.fromSq) {
      const srcCell = squareEls.get(state.drag.fromSq);
      if (srcCell) srcCell.classList.add("drag-source");
    }

    renderHeader();
    renderOverlaySvg();
  }

  function renderHeader() {
    const turn = state.editorMode ? state.editorTurn : state.game.turn();
    const dot = els.turnIndicator.querySelector(".turn-dot");
    dot.className = "turn-dot " + (turn === "w" ? "white" : "black");
    els.turnText.textContent = turn === "w" ? "Putih" : "Hitam";

    els.gameStatusBadge.classList.remove("pill-check", "pill-over");
    if (state.editorMode) {
      els.gameStatusBadge.textContent = "Editor";
      els.gameStatusBadge.classList.add("pill-over");
    } else if (state.game.in_checkmate()) {
      els.gameStatusBadge.textContent = "Skakmat";
      els.gameStatusBadge.classList.add("pill-check");
    } else if (state.game.in_stalemate()) {
      els.gameStatusBadge.textContent = "Stalemate";
      els.gameStatusBadge.classList.add("pill-over");
    } else if (state.game.in_draw()) {
      if (state.game.insufficient_material()) {
        els.gameStatusBadge.textContent = "Remis (Kurang bidak)";
      } else if (state.game.in_threefold_repetition()) {
        els.gameStatusBadge.textContent = "Remis (Repetisi 3x)";
      } else {
        els.gameStatusBadge.textContent = "Remis";
      }
      els.gameStatusBadge.classList.add("pill-over");
    } else if (state.game.in_check()) {
      els.gameStatusBadge.textContent = "Skak";
      els.gameStatusBadge.classList.add("pill-check");
    } else {
      els.gameStatusBadge.textContent = "Normal";
    }

    els.btnUndo.disabled = state.editorMode || state.currentPly <= 0;
    els.btnRedo.disabled = state.editorMode || state.currentPly >= state.moveHistory.length;
    els.btnTogglePause.textContent = state.paused ? "Lanjut" : "Jeda";
  }

  function renderEvalBar() {
    const evalObj = state.currentEvalWhite;
    const pct = evalObj.isCheckmate
      ? (evalObj.winner === "w" ? 100 : 0)
      : evalObj.winWhite;
    els.evalFillWhite.style.height = Math.max(0, Math.min(100, pct)).toFixed(1) + "%";
    els.evalScoreText.textContent = ChessEval.formatEvalWhite(evalObj);
    if (pct >= 55) {
      els.evalScoreText.classList.add("on-white");
    } else {
      els.evalScoreText.classList.remove("on-white");
    }
  }

  function createSvgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs).forEach((k) => el.setAttribute(k, String(attrs[k])));
    return el;
  }

  function renderOverlaySvg() {
    els.arrowLayer.innerHTML = "";
    els.badgeLayer.innerHTML = "";
    if (state.editorMode) return;

    const currentFen = state.game.fen();
    if (
      state.settings.showArrows &&
      shouldShowSuggestionForTurn() &&
      state.activeMainFen === currentFen &&
      state.currentLines.length > 0
    ) {
      const styles = [
        null,
        { stroke: "rgba(76, 175, 80, 0.85)", width: 17, marker: "url(#arrowHeadBest)" },
        { stroke: "rgba(66, 165, 245, 0.78)", width: 12, marker: "url(#arrowHeadSecond)" },
        { stroke: "rgba(255, 167, 38, 0.74)", width: 9, marker: "url(#arrowHeadThird)" }
      ];

      for (let i = state.currentLines.length - 1; i >= 0; i--) {
        const line = state.currentLines[i];
        if (!line || !line.firstMove) continue;

        const from = squareToCoords(line.firstMove.from, state.flipped);
        const to = squareToCoords(line.firstMove.to, state.flipped);
        const x1 = from.col * 100 + 50;
        const y1 = from.row * 100 + 50;
        const x2 = to.col * 100 + 50;
        const y2 = to.row * 100 + 50;

        const dx = x2 - x1;
        const dy = y2 - y1;
        const dist = Math.hypot(dx, dy);
        if (dist < 1) continue;

        const ux = dx / dist;
        const uy = dy / dist;
        const startX = x1 + ux * 12;
        const startY = y1 + uy * 12;
        const endX = x2 - ux * 24;
        const endY = y2 - uy * 24;

        if (i === 0) {
          els.arrowLayer.appendChild(createSvgEl("rect", {
            x: from.col * 100,
            y: from.row * 100,
            width: 100,
            height: 100,
            fill: "rgba(76, 175, 80, 0.14)"
          }));
          els.arrowLayer.appendChild(createSvgEl("rect", {
            x: to.col * 100,
            y: to.row * 100,
            width: 100,
            height: 100,
            fill: "rgba(76, 175, 80, 0.24)"
          }));
        }

        const st = styles[line.rank] || styles[3];
        els.arrowLayer.appendChild(createSvgEl("line", {
          x1: startX.toFixed(1),
          y1: startY.toFixed(1),
          x2: endX.toFixed(1),
          y2: endY.toFixed(1),
          stroke: st.stroke,
          "stroke-width": st.width,
          "stroke-linecap": "round",
          "marker-end": st.marker
        }));
      }
    }

    const lastMove = state.currentPly > 0 ? state.moveHistory[state.currentPly - 1] : null;
    if (lastMove && lastMove.qualityKey && shouldShowFeedbackForRecord(lastMove)) {
      const meta = QUALITY_META[lastMove.qualityKey];
      if (meta) {
        const dest = squareToCoords(lastMove.to, state.flipped);
        const bx = dest.col * 100 + 82;
        const by = dest.row * 100 + 18;
        els.badgeLayer.appendChild(createSvgEl("circle", {
          cx: bx,
          cy: by,
          r: 15,
          fill: meta.color,
          stroke: "#121417",
          "stroke-width": 2.4
        }));

        if (meta.icon === "best") {
          const pts = [];
          for (let i = 0; i < 10; i++) {
            const ang = (-90 + i * 36) * (Math.PI / 180);
            const rad = i % 2 === 0 ? 8.2 : 3.8;
            pts.push((bx + Math.cos(ang) * rad).toFixed(1) + "," + (by + Math.sin(ang) * rad).toFixed(1));
          }
          els.badgeLayer.appendChild(createSvgEl("polygon", {
            points: pts.join(" "),
            fill: "#101418"
          }));
        } else if (meta.icon === "good") {
          els.badgeLayer.appendChild(createSvgEl("path", {
            d: "M " + (bx - 6.5) + " " + (by + 0.5) + " L " + (bx - 1.8) + " " + (by + 5.2) + " L " + (bx + 6.8) + " " + (by - 4.8),
            fill: "none",
            stroke: "#101418",
            "stroke-width": 3,
            "stroke-linecap": "round",
            "stroke-linejoin": "round"
          }));
        } else {
          const txt = createSvgEl("text", {
            x: bx,
            y: by + 5.2,
            "text-anchor": "middle",
            "font-size": meta.symbol.length > 1 ? 13 : 16,
            "font-weight": 800,
            fill: meta.key === "blunder" ? "#FFFFFF" : "#101418",
            "font-family": "sans-serif"
          });
          txt.textContent = meta.symbol;
          els.badgeLayer.appendChild(txt);
        }
      }
    }
  }

  function renderSuggestion() {
    if (state.editorMode) {
      els.suggestionEval.textContent = "-";
      els.suggestionText.textContent = "Susun posisi lalu tekan Selesai & Analisis.";
      els.suggestionPv.textContent = "";
      els.btnPlayBest.disabled = true;
      return;
    }

    if (state.game.in_checkmate()) {
      const winnerLabel = state.game.turn() === "w" ? "Hitam" : "Putih";
      els.suggestionEval.textContent = ChessEval.formatEvalWhite(state.currentEvalWhite);
      els.suggestionText.textContent = "Permainan selesai: Skakmat (" + winnerLabel + " menang).";
      els.suggestionPv.textContent = "";
      els.btnPlayBest.disabled = true;
      return;
    }

    if (state.game.in_stalemate()) {
      els.suggestionEval.textContent = "0.0";
      els.suggestionText.textContent = "Permainan selesai: Stalemate (Remis).";
      els.suggestionPv.textContent = "";
      els.btnPlayBest.disabled = true;
      return;
    }

    if (state.game.in_draw()) {
      els.suggestionEval.textContent = "0.0";
      els.suggestionText.textContent = "Permainan selesai: Remis.";
      els.suggestionPv.textContent = "";
      els.btnPlayBest.disabled = true;
      return;
    }

    if (engine.failed) {
      els.suggestionEval.textContent = "-";
      els.suggestionText.textContent = "Engine tidak aktif. Periksa pesan error di atas.";
      els.suggestionPv.textContent = "";
      els.btnPlayBest.disabled = true;
      return;
    }

    if (!shouldShowSuggestionForTurn()) {
      const targetLabel = state.settings.suggestFor === "w" ? "Putih" : "Hitam";
      const turnLabel = state.game.turn() === "w" ? "Putih" : "Hitam";
      els.suggestionEval.textContent = ChessEval.formatEvalWhite(state.currentEvalWhite);
      els.suggestionText.textContent = "Saran disaring untuk " + targetLabel + " (giliran " + turnLabel + ").";
      els.suggestionPv.textContent = "";
      els.btnPlayBest.disabled = true;
      return;
    }

    if (state.paused) {
      els.suggestionEval.textContent = ChessEval.formatEvalWhite(state.currentEvalWhite);
      els.suggestionText.textContent = "Analisis dijeda. Tekan Lanjut untuk saran langkah.";
      els.suggestionPv.textContent = "";
      els.btnPlayBest.disabled = true;
      return;
    }

    const top = state.currentLines[0];
    if (!top || !top.firstMove || state.activeMainFen !== state.game.fen()) {
      els.suggestionEval.textContent = ChessEval.formatEvalWhite(state.currentEvalWhite);
      els.suggestionText.textContent = "Menganalisis langkah terbaik...";
      els.suggestionPv.textContent = "";
      els.btnPlayBest.disabled = true;
      return;
    }

    els.suggestionEval.textContent = ChessEval.formatEvalWhite(top);
    els.suggestionText.textContent = top.description;
    els.suggestionPv.textContent = "Lanjutan: " + top.sanLine.join(" ");
    els.btnPlayBest.disabled = false;
  }

  function renderFeedbackCard() {
    const record = state.currentPly > 0 ? state.moveHistory[state.currentPly - 1] : null;
    if (!shouldShowFeedbackForRecord(record)) {
      els.feedbackCard.classList.add("hidden");
      return;
    }

    els.feedbackCard.classList.remove("hidden");
    els.feedbackMoveText.textContent = record.san + " (" + record.from + " -> " + record.to + ")";

    els.feedbackBadge.className = "quality-badge";
    if (record.ratingStatus === "pending" || !record.qualityKey) {
      els.feedbackBadge.classList.add("q-pending");
      els.feedbackBadge.textContent = "Menilai...";
      els.feedbackEvalDelta.textContent = "";
      els.feedbackBetter.classList.add("hidden");
      els.btnRetryMove.classList.add("hidden");
      return;
    }

    const meta = QUALITY_META[record.qualityKey];
    els.feedbackBadge.classList.add(meta.cls);
    const iconHtml = meta.icon ? ChessPieces.qualityIcon(meta.icon) : "";
    const labelText = meta.symbol ? meta.label + " " + meta.symbol : meta.label;
    els.feedbackBadge.innerHTML = iconHtml + "<span>" + labelText + "</span>";

    const beforeText = ChessEval.formatEvalWhite(record.evalBeforeWhite);
    const afterText = ChessEval.formatEvalWhite(record.evalAfterWhite);
    els.feedbackEvalDelta.textContent = beforeText + " -> " + afterText;

    const showCorrection = meta.key === "inacc" || meta.key === "mistake" || meta.key === "blunder";
    if (showCorrection && record.bestBeforeSan) {
      els.feedbackBetter.textContent = "Seharusnya: " + record.bestBeforeSan;
      els.feedbackBetter.classList.remove("hidden");
      els.btnRetryMove.classList.remove("hidden");
    } else if (showCorrection) {
      els.feedbackBetter.textContent = "Langkah ini menurunkan peluang menang cukup besar.";
      els.feedbackBetter.classList.remove("hidden");
      els.btnRetryMove.classList.remove("hidden");
    } else {
      els.feedbackBetter.classList.add("hidden");
      els.btnRetryMove.classList.add("hidden");
    }
  }

  function renderCandidates() {
    els.candidatesList.innerHTML = "";

    if (state.editorMode || state.game.game_over()) {
      els.candidatesList.innerHTML = `<div class="empty-hint">Tidak ada kandidat langkah.</div>`;
      return;
    }

    if (!shouldShowSuggestionForTurn()) {
      const target = state.settings.suggestFor === "w" ? "Putih" : "Hitam";
      els.candidatesList.innerHTML = `<div class="empty-hint">Kandidat hanya ditampilkan saat giliran ${target}.</div>`;
      return;
    }

    if (state.currentLines.length === 0 || state.activeMainFen !== state.game.fen()) {
      els.candidatesList.innerHTML = `<div class="empty-hint">Belum ada kandidat langkah.</div>`;
      return;
    }

    for (let i = 0; i < state.currentLines.length; i++) {
      const line = state.currentLines[i];
      if (!line || !line.firstMove) continue;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "candidate-row";

      const rankBadge = document.createElement("span");
      rankBadge.className = "cand-rank cand-rank-" + line.rank;
      rankBadge.textContent = String(line.rank);

      const score = document.createElement("span");
      score.className = "cand-score";
      score.textContent = ChessEval.formatEvalWhite(line);

      const sanText = document.createElement("span");
      sanText.className = "cand-line";
      sanText.textContent = line.sanLine.join(" ");

      btn.appendChild(rankBadge);
      btn.appendChild(score);
      btn.appendChild(sanText);

      btn.addEventListener("click", () => {
        playUciMove(line.firstMove.uci);
      });

      els.candidatesList.appendChild(btn);
    }
  }

  function renderHistoryStrip() {
    els.historyStrip.innerHTML = "";
    if (state.moveHistory.length === 0) {
      els.historyStrip.innerHTML = `<span class="empty-hint">Belum ada langkah dimainkan.</span>`;
      return;
    }

    const startTurn = state.baseFen.split(/\s+/)[1] || "w";
    const startFullmove = parseInt(state.baseFen.split(/\s+/)[5], 10) || 1;

    for (let i = 0; i < state.moveHistory.length; i++) {
      const rec = state.moveHistory[i];
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "history-chip" + (i === state.currentPly - 1 ? " active" : "");

      const moveOffset = startTurn === "w" ? i : i + 1;
      const moveNum = startFullmove + Math.floor(moveOffset / 2);
      const prefix = rec.moverColor === "w" ? moveNum + ". " : (i === 0 ? moveNum + "... " : "");

      if (state.settings.showQuality && rec.qualityKey && QUALITY_META[rec.qualityKey]) {
        const dot = document.createElement("span");
        dot.className = "q-dot " + QUALITY_META[rec.qualityKey].cls;
        chip.appendChild(dot);
      }

      const txt = document.createElement("span");
      txt.textContent = prefix + rec.san;
      chip.appendChild(txt);

      const targetPly = i + 1;
      chip.addEventListener("click", () => jumpToPly(targetPly));
      els.historyStrip.appendChild(chip);
    }

    const activeChip = els.historyStrip.querySelector(".history-chip.active");
    if (activeChip) {
      const stripRect = els.historyStrip.getBoundingClientRect();
      const chipRect = activeChip.getBoundingClientRect();
      if (chipRect.left < stripRect.left) {
        els.historyStrip.scrollLeft += chipRect.left - stripRect.left - 8;
      } else if (chipRect.right > stripRect.right) {
        els.historyStrip.scrollLeft += chipRect.right - stripRect.right + 8;
      }
    }
  }

  function executeMove(from, to, promotion) {
    const beforeFen = state.game.fen();
    const moveObj = promotion ? { from: from, to: to, promotion: promotion } : { from: from, to: to };
    const result = state.game.move(moveObj);
    if (!result) return false;

    const afterFen = state.game.fen();
    if (state.currentPly < state.moveHistory.length) {
      state.moveHistory = state.moveHistory.slice(0, state.currentPly);
    }

    const record = {
      fenBefore: beforeFen,
      fenAfter: afterFen,
      uci: result.from + result.to + (result.promotion || ""),
      from: result.from,
      to: result.to,
      san: result.san,
      moverColor: result.color,
      evalBeforeWhite: null,
      evalAfterWhite: null,
      bestBeforeUci: null,
      bestBeforeSan: null,
      label: null,
      qualityKey: null,
      symbol: "",
      winLoss: null,
      ratingStatus: "unrated"
    };

    state.moveHistory.push(record);
    state.currentPly = state.moveHistory.length;
    state.selectedSquare = null;
    state.legalTargets = [];

    renderBoard();
    renderFeedbackCard();
    renderHistoryStrip();
    startPositionAnalysis({ newMoveRecord: record });
    return true;
  }

  function playUciMove(uci) {
    if (state.editorMode) return;
    const verified = ChessEval.validateLegalUci(state.game.fen(), uci);
    if (!verified) {
      showToast("Langkah saran tidak cocok dengan posisi saat ini.");
      return;
    }
    executeMove(verified.from, verified.to, verified.promotion || undefined);
  }

  function attemptBoardMove(from, to) {
    const candidates = state.game
      .moves({ square: from, verbose: true })
      .filter((m) => m.to === to);
    if (candidates.length === 0) return false;

    const needsPromotion = candidates.some((m) => m.flags.indexOf("p") !== -1);
    if (needsPromotion) {
      openPromotionModal(from, to, state.game.turn());
      return true;
    }

    return executeMove(from, to);
  }

  function openPromotionModal(from, to, color) {
    state.pendingPromotion = { from: from, to: to };
    els.promotionChoices.innerHTML = "";
    const types = ["q", "r", "b", "n"];
    types.forEach((t) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "promo-btn";
      btn.setAttribute("aria-label", ChessPieces.LABELS[t] || t);
      btn.innerHTML = ChessPieces.svg(color, t);
      btn.addEventListener("click", () => {
        const pending = state.pendingPromotion;
        closePromotionModal();
        if (pending) {
          executeMove(pending.from, pending.to, t);
        }
      });
      els.promotionChoices.appendChild(btn);
    });
    els.promotionModal.classList.remove("hidden");
  }

  function closePromotionModal() {
    state.pendingPromotion = null;
    els.promotionModal.classList.add("hidden");
  }

  function jumpToPly(targetPly) {
    const clamped = Math.max(0, Math.min(state.moveHistory.length, targetPly));
    if (clamped === state.currentPly) return;

    const sim = new Chess();
    sim.load(state.baseFen);
    for (let i = 0; i < clamped; i++) {
      const rec = state.moveHistory[i];
      const promo = rec.uci.length === 5 ? rec.uci[4] : undefined;
      sim.move(promo ? { from: rec.from, to: rec.to, promotion: promo } : { from: rec.from, to: rec.to });
    }

    state.game = sim;
    state.currentPly = clamped;
    state.selectedSquare = null;
    state.legalTargets = [];

    renderBoard();
    renderFeedbackCard();
    renderHistoryStrip();
    startPositionAnalysis({});
  }

  function resetGame(fen) {
    const targetFen = fen || START_FEN;
    const sim = new Chess();
    const validation = sim.validate_fen(targetFen);
    if (!validation.valid || !sim.load(targetFen)) {
      return { ok: false, error: validation.error || "FEN tidak valid." };
    }

    state.game = sim;
    state.baseFen = sim.fen();
    state.moveHistory = [];
    state.currentPly = 0;
    state.selectedSquare = null;
    state.legalTargets = [];
    state.currentEvalWhite = { scoreType: "cp", scoreValue: 0, winWhite: 50, isCheckmate: false, winner: null };
    state.currentLines = [];

    renderBoard();
    renderEvalBar();
    renderFeedbackCard();
    renderHistoryStrip();
    startPositionAnalysis({});
    return { ok: true };
  }

  function selectSquare(sq) {
    const piece = state.game.get(sq);
    if (!piece || piece.color !== state.game.turn()) {
      state.selectedSquare = null;
      state.legalTargets = [];
      return;
    }
    state.selectedSquare = sq;
    state.legalTargets = state.game.moves({ square: sq, verbose: true });
  }

  function getSquareFromPoint(clientX, clientY) {
    const rect = els.board.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
      return null;
    }
    const col = Math.floor(((clientX - rect.left) / rect.width) * 8);
    const row = Math.floor(((clientY - rect.top) / rect.height) * 8);
    return coordsToSquare(col, row, state.flipped);
  }

  function onBoardPointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    const sq = getSquareFromPoint(event.clientX, event.clientY);
    if (!sq) return;

    if (state.editorMode) {
      event.preventDefault();
      if (state.editorTool.kind === "erase") {
        delete state.editorBoard[sq];
      } else {
        state.editorBoard[sq] = { color: state.editorTool.color, type: state.editorTool.type };
      }
      renderBoard();
      return;
    }

    if (state.game.game_over()) return;
    event.preventDefault();

    const piece = state.game.get(sq);
    const isOwnPiece = Boolean(piece && piece.color === state.game.turn());

    if (state.selectedSquare && !isOwnPiece) {
      const moved = attemptBoardMove(state.selectedSquare, sq);
      if (!moved) {
        state.selectedSquare = null;
        state.legalTargets = [];
        renderBoard();
      }
      return;
    }

    if (isOwnPiece) {
      const alreadySelected = state.selectedSquare === sq;
      state.drag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        fromSq: sq,
        piece: piece,
        alreadySelected: alreadySelected,
        moved: false,
        ghost: null
      };
      selectSquare(sq);
      renderBoard();
      if (typeof els.boardWrapper.setPointerCapture === "function") {
        try {
          els.boardWrapper.setPointerCapture(event.pointerId);
        } catch (err) {
          console.warn("Pointer capture dilewati:", err);
        }
      }
    } else {
      state.selectedSquare = null;
      state.legalTargets = [];
      renderBoard();
    }
  }

  function onBoardPointerMove(event) {
    if (!state.drag || event.pointerId !== state.drag.pointerId) return;
    const dist = Math.hypot(event.clientX - state.drag.startX, event.clientY - state.drag.startY);
    if (!state.drag.moved && dist > 6) {
      state.drag.moved = true;
      const rect = els.board.getBoundingClientRect();
      const size = (rect.width / 8) * 1.15;
      const ghost = document.createElement("div");
      ghost.className = "drag-ghost";
      ghost.style.width = size + "px";
      ghost.style.height = size + "px";
      ghost.innerHTML = ChessPieces.svg(state.drag.piece.color, state.drag.piece.type);
      document.body.appendChild(ghost);
      state.drag.ghost = ghost;
      renderBoard();
    }
    if (state.drag.ghost) {
      state.drag.ghost.style.left = event.clientX + "px";
      state.drag.ghost.style.top = event.clientY + "px";
    }
  }

  function finishDrag(event) {
    if (!state.drag || event.pointerId !== state.drag.pointerId) return;
    const drag = state.drag;
    state.drag = null;

    if (drag.ghost && drag.ghost.parentNode) {
      drag.ghost.parentNode.removeChild(drag.ghost);
    }
    if (typeof els.boardWrapper.releasePointerCapture === "function") {
      try {
        els.boardWrapper.releasePointerCapture(drag.pointerId);
      } catch (err) {
        console.warn("Release capture dilewati:", err);
      }
    }

    if (drag.moved) {
      const targetSq = getSquareFromPoint(event.clientX, event.clientY);
      if (targetSq && targetSq !== drag.fromSq) {
        const moved = attemptBoardMove(drag.fromSq, targetSq);
        if (moved) return;
        const targetPiece = state.game.get(targetSq);
        if (targetPiece && targetPiece.color === state.game.turn()) {
          selectSquare(targetSq);
        }
      }
      renderBoard();
    } else if (drag.alreadySelected) {
      state.selectedSquare = null;
      state.legalTargets = [];
      renderBoard();
    }
  }

  function buildEditorPalette() {
    els.editorPalette.innerHTML = "";
    const pieces = [
      { color: "w", type: "k" }, { color: "w", type: "q" }, { color: "w", type: "r" },
      { color: "w", type: "b" }, { color: "w", type: "n" }, { color: "w", type: "p" },
      { color: "b", type: "k" }, { color: "b", type: "q" }, { color: "b", type: "r" },
      { color: "b", type: "b" }, { color: "b", type: "n" }, { color: "b", type: "p" }
    ];

    pieces.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "palette-btn";
      btn.dataset.tool = p.color + p.type;
      btn.innerHTML = ChessPieces.svg(p.color, p.type);
      btn.addEventListener("click", () => {
        state.editorTool = { kind: "piece", color: p.color, type: p.type };
        syncEditorPaletteActive();
      });
      els.editorPalette.appendChild(btn);
    });

    const eraseBtn = document.createElement("button");
    eraseBtn.type = "button";
    eraseBtn.className = "palette-btn";
    eraseBtn.dataset.tool = "erase";
    eraseBtn.textContent = "Hapus";
    eraseBtn.addEventListener("click", () => {
      state.editorTool = { kind: "erase" };
      syncEditorPaletteActive();
    });
    els.editorPalette.appendChild(eraseBtn);
    syncEditorPaletteActive();
  }

  function syncEditorPaletteActive() {
    const activeKey = state.editorTool.kind === "erase"
      ? "erase"
      : state.editorTool.color + state.editorTool.type;
    els.editorPalette.querySelectorAll(".palette-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tool === activeKey);
    });
  }

  function loadFenIntoEditor(fen) {
    const sim = new Chess();
    if (!sim.load(fen)) return;
    state.editorBoard = {};
    const grid = sim.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = grid[r][c];
        if (piece) {
          const sq = String.fromCharCode(97 + c) + String(8 - r);
          state.editorBoard[sq] = { color: piece.color, type: piece.type };
        }
      }
    }
    const parts = fen.split(/\s+/);
    state.editorTurn = parts[1] === "b" ? "b" : "w";
    const castling = parts[2] || "-";
    els.castleK.checked = castling.indexOf("K") !== -1;
    els.castleQ.checked = castling.indexOf("Q") !== -1;
    els.castlek.checked = castling.indexOf("k") !== -1;
    els.castleq.checked = castling.indexOf("q") !== -1;
    syncEditorTurnButtons();
  }

  function syncEditorTurnButtons() {
    els.editorTurnWhite.classList.toggle("active", state.editorTurn === "w");
    els.editorTurnBlack.classList.toggle("active", state.editorTurn === "b");
  }

  function enterEditorMode() {
    state.editorMode = true;
    state.selectedSquare = null;
    state.legalTargets = [];
    loadFenIntoEditor(state.game.fen());
    els.editorError.classList.add("hidden");
    els.editorPanel.classList.remove("hidden");
    els.btnToggleEditor.textContent = "Tutup Editor";
    clearPendingUiRender();
    engine.cancel();
    renderBoard();
    renderFeedbackCard();
    renderSuggestion();
    renderCandidates();
    setEngineBadge("Mode Editor", "paused");
  }

  function exitEditorMode(resumeAnalysis) {
    state.editorMode = false;
    els.editorPanel.classList.add("hidden");
    els.editorError.classList.add("hidden");
    els.btnToggleEditor.textContent = "Editor";
    renderBoard();
    renderFeedbackCard();
    if (resumeAnalysis) {
      startPositionAnalysis({});
    }
  }

  function buildEditorFen() {
    let whiteKings = 0;
    let blackKings = 0;
    const rows = [];

    for (let r = 8; r >= 1; r--) {
      let empty = 0;
      let rowStr = "";
      for (let c = 0; c < 8; c++) {
        const sq = String.fromCharCode(97 + c) + String(r);
        const piece = state.editorBoard[sq];
        if (!piece) {
          empty += 1;
        } else {
          if (empty > 0) {
            rowStr += String(empty);
            empty = 0;
          }
          if (piece.type === "p" && (r === 1 || r === 8)) {
            return { error: "Pion tidak boleh diletakkan di rank 1 atau rank 8." };
          }
          if (piece.type === "k") {
            if (piece.color === "w") whiteKings += 1;
            else blackKings += 1;
          }
          rowStr += piece.color === "w" ? piece.type.toUpperCase() : piece.type;
        }
      }
      if (empty > 0) rowStr += String(empty);
      rows.push(rowStr);
    }

    if (whiteKings !== 1 || blackKings !== 1) {
      return { error: "Posisi harus memiliki tepat 1 Raja Putih dan 1 Raja Hitam." };
    }

    let castling = "";
    const wKing = state.editorBoard.e1;
    const bKing = state.editorBoard.e8;
    if (els.castleK.checked && wKing && wKing.color === "w" && wKing.type === "k" && state.editorBoard.h1 && state.editorBoard.h1.color === "w" && state.editorBoard.h1.type === "r") {
      castling += "K";
    }
    if (els.castleQ.checked && wKing && wKing.color === "w" && wKing.type === "k" && state.editorBoard.a1 && state.editorBoard.a1.color === "w" && state.editorBoard.a1.type === "r") {
      castling += "Q";
    }
    if (els.castlek.checked && bKing && bKing.color === "b" && bKing.type === "k" && state.editorBoard.h8 && state.editorBoard.h8.color === "b" && state.editorBoard.h8.type === "r") {
      castling += "k";
    }
    if (els.castleq.checked && bKing && bKing.color === "b" && bKing.type === "k" && state.editorBoard.a8 && state.editorBoard.a8.color === "b" && state.editorBoard.a8.type === "r") {
      castling += "q";
    }
    if (!castling) castling = "-";

    const fen = rows.join("/") + " " + state.editorTurn + " " + castling + " - 0 1";
    const sim = new Chess();
    const check = sim.validate_fen(fen);
    if (!check.valid || !sim.load(fen)) {
      return { error: "Posisi tidak valid: " + (check.error || "periksa ulang bidak dan giliran.") };
    }
    return { fen: sim.fen() };
  }

  function syncSettingsUi() {
    els.depthSlider.value = String(state.settings.depth);
    els.depthValue.textContent = String(state.settings.depth);
    els.multiPv1.classList.toggle("active", state.settings.multiPv === 1);
    els.multiPv3.classList.toggle("active", state.settings.multiPv === 3);
    els.suggestAll.classList.toggle("active", state.settings.suggestFor === "all");
    els.suggestWhite.classList.toggle("active", state.settings.suggestFor === "w");
    els.suggestBlack.classList.toggle("active", state.settings.suggestFor === "b");
    els.toggleArrows.checked = state.settings.showArrows;
    els.toggleQuality.checked = state.settings.showQuality;
  }

  function copyFenToClipboard() {
    const fen = state.game.fen();
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(fen)
        .then(() => showToast("FEN disalin ke clipboard."))
        .catch(() => fallbackCopyText(fen));
      return;
    }
    fallbackCopyText(fen);
  }

  function fallbackCopyText(text) {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    try {
      const ok = document.execCommand("copy");
      showToast(ok ? "FEN disalin ke clipboard." : "Gagal menyalin FEN.");
    } catch (err) {
      showToast("Gagal menyalin FEN.");
    }
    document.body.removeChild(area);
  }

  function openFenModal() {
    els.fenInput.value = state.game.fen();
    els.fenError.classList.add("hidden");
    els.fenModal.classList.remove("hidden");
    els.fenInput.focus();
  }

  function closeFenModal() {
    els.fenModal.classList.add("hidden");
  }

  function bindEvents() {
    els.btnDismissError.addEventListener("click", hideError);

    els.boardWrapper.addEventListener("pointerdown", onBoardPointerDown);
    els.boardWrapper.addEventListener("pointermove", onBoardPointerMove);
    els.boardWrapper.addEventListener("pointerup", finishDrag);
    els.boardWrapper.addEventListener("pointercancel", finishDrag);

    els.btnPlayBest.addEventListener("click", () => {
      const top = state.currentLines[0];
      if (top && top.firstMove) {
        playUciMove(top.firstMove.uci);
      }
    });

    els.btnRetryMove.addEventListener("click", () => {
      jumpToPly(state.currentPly - 1);
    });

    els.btnUndo.addEventListener("click", () => jumpToPly(state.currentPly - 1));
    els.btnRedo.addEventListener("click", () => jumpToPly(state.currentPly + 1));

    els.btnFlip.addEventListener("click", () => {
      state.flipped = !state.flipped;
      rebuildBoardDom();
      renderBoard();
    });

    els.btnReset.addEventListener("click", () => {
      if (state.editorMode) exitEditorMode(false);
      resetGame(START_FEN);
      showToast("Posisi direset ke awal.");
    });

    els.btnToggleEditor.addEventListener("click", () => {
      if (state.editorMode) exitEditorMode(true);
      else enterEditorMode();
    });

    els.btnCopyFen.addEventListener("click", copyFenToClipboard);
    els.btnOpenFenModal.addEventListener("click", openFenModal);
    els.btnFenCancel.addEventListener("click", closeFenModal);
    els.btnFenApply.addEventListener("click", () => {
      const raw = els.fenInput.value.trim();
      const res = resetGame(raw);
      if (!res.ok) {
        els.fenError.textContent = "FEN tidak valid: " + res.error;
        els.fenError.classList.remove("hidden");
        return;
      }
      if (state.editorMode) exitEditorMode(false);
      closeFenModal();
      showToast("FEN diterapkan.");
    });

    els.btnPromoCancel.addEventListener("click", () => {
      closePromotionModal();
      state.selectedSquare = null;
      state.legalTargets = [];
      renderBoard();
    });

    els.btnTogglePause.addEventListener("click", () => {
      state.paused = !state.paused;
      renderHeader();
      startPositionAnalysis({});
    });

    els.editorTurnWhite.addEventListener("click", () => {
      state.editorTurn = "w";
      syncEditorTurnButtons();
      renderHeader();
    });

    els.editorTurnBlack.addEventListener("click", () => {
      state.editorTurn = "b";
      syncEditorTurnButtons();
      renderHeader();
    });

    els.btnEditorClear.addEventListener("click", () => {
      state.editorBoard = {};
      els.editorError.classList.add("hidden");
      renderBoard();
    });

    els.btnEditorStart.addEventListener("click", () => {
      loadFenIntoEditor(START_FEN);
      els.editorError.classList.add("hidden");
      renderBoard();
    });

    els.btnEditorCancel.addEventListener("click", () => {
      exitEditorMode(true);
    });

    els.btnEditorDone.addEventListener("click", () => {
      const built = buildEditorFen();
      if (built.error) {
        els.editorError.textContent = built.error;
        els.editorError.classList.remove("hidden");
        return;
      }
      exitEditorMode(false);
      resetGame(built.fen);
      showToast("Posisi editor diterapkan.");
    });

    els.depthSlider.addEventListener("input", () => {
      state.settings.depth = parseInt(els.depthSlider.value, 10) || 10;
      els.depthValue.textContent = String(state.settings.depth);
    });

    els.depthSlider.addEventListener("change", () => {
      saveSettings();
      if (!state.editorMode && !state.paused) startPositionAnalysis({});
    });

    els.multiPv1.addEventListener("click", () => {
      if (state.settings.multiPv === 1) return;
      state.settings.multiPv = 1;
      saveSettings();
      syncSettingsUi();
      if (!state.editorMode && !state.paused) startPositionAnalysis({});
    });

    els.multiPv3.addEventListener("click", () => {
      if (state.settings.multiPv === 3) return;
      state.settings.multiPv = 3;
      saveSettings();
      syncSettingsUi();
      if (!state.editorMode && !state.paused) startPositionAnalysis({});
    });

    function setSuggestFilter(val) {
      state.settings.suggestFor = val;
      saveSettings();
      syncSettingsUi();
      renderSuggestion();
      renderCandidates();
      renderFeedbackCard();
      renderOverlaySvg();
    }

    els.suggestAll.addEventListener("click", () => setSuggestFilter("all"));
    els.suggestWhite.addEventListener("click", () => setSuggestFilter("w"));
    els.suggestBlack.addEventListener("click", () => setSuggestFilter("b"));

    els.toggleArrows.addEventListener("change", () => {
      state.settings.showArrows = els.toggleArrows.checked;
      saveSettings();
      renderOverlaySvg();
    });

    els.toggleQuality.addEventListener("change", () => {
      state.settings.showQuality = els.toggleQuality.checked;
      saveSettings();
      renderFeedbackCard();
      renderHistoryStrip();
      renderOverlaySvg();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (!els.fenModal.classList.contains("hidden")) {
          closeFenModal();
        } else if (!els.promotionModal.classList.contains("hidden")) {
          closePromotionModal();
        } else if (state.editorMode) {
          exitEditorMode(true);
        }
      }
    });

    window.addEventListener("beforeunload", () => {
      clearPendingUiRender();
      engine.dispose();
    });
  }

  function init() {
    rebuildBoardDom();
    buildEditorPalette();
    syncSettingsUi();
    bindEvents();
    renderBoard();
    renderEvalBar();
    renderFeedbackCard();
    renderHistoryStrip();
    renderSuggestion();
    renderCandidates();
    engine.init();
    startPositionAnalysis({});
  }

  init();
})();
