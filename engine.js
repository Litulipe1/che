(function (global) {
  const WORKER_URL = "./vendor/stockfish.js?v=10.0.2";

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function fenKey(fen) {
    return String(fen || "").trim().split(/\s+/).slice(0, 4).join(" ");
  }

  function scoreToWinWhite(scoreType, scoreValue) {
    if (scoreType === "mate") {
      if (scoreValue > 0) return 100;
      if (scoreValue < 0) return 0;
      return 50;
    }
    const clamped = clamp(scoreValue, -1000, 1000);
    return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  }

  function formatEvalWhite(evalObj) {
    if (!evalObj) return "0.0";
    if (evalObj.isCheckmate) {
      return evalObj.winner === "w" ? "1-0" : "0-1";
    }
    if (evalObj.scoreType === "mate") {
      const n = Math.abs(evalObj.scoreValue);
      if (evalObj.scoreValue > 0) return "+M" + n;
      if (evalObj.scoreValue < 0) return "-M" + n;
      return "M0";
    }
    const pawns = evalObj.scoreValue / 100;
    if (Math.abs(pawns) < 0.05) return "0.0";
    return (pawns > 0 ? "+" : "") + pawns.toFixed(1);
  }

  function parseUciMove(uci) {
    if (typeof uci !== "string") return null;
    const trimmed = uci.trim().toLowerCase();
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(trimmed)) return null;
    return {
      uci: trimmed,
      from: trimmed.slice(0, 2),
      to: trimmed.slice(2, 4),
      promotion: trimmed.length === 5 ? trimmed[4] : undefined
    };
  }

  function describePvLine(fen, pvUciList, maxSanMoves) {
    const empty = {
      firstMove: null,
      sanLine: [],
      description: ""
    };
    if (!Array.isArray(pvUciList) || pvUciList.length === 0) return empty;
    if (typeof Chess !== "function") return empty;

    const sim = new Chess();
    if (!sim.load(fen)) return empty;

    const sanLine = [];
    let firstMove = null;
    const limit = maxSanMoves || 6;

    for (let i = 0; i < pvUciList.length && sanLine.length < limit; i++) {
      const parsed = parseUciMove(pvUciList[i]);
      if (!parsed) break;
      const moveObj = parsed.promotion
        ? { from: parsed.from, to: parsed.to, promotion: parsed.promotion }
        : { from: parsed.from, to: parsed.to };
      const executed = sim.move(moveObj);
      if (!executed) break;

      if (i === 0) {
        firstMove = {
          uci: parsed.uci,
          from: executed.from,
          to: executed.to,
          san: executed.san,
          piece: executed.piece,
          color: executed.color,
          promotion: executed.promotion || null,
          flags: executed.flags || ""
        };
      }
      sanLine.push(executed.san);
    }

    if (!firstMove) return empty;

    const labels = (global.ChessPieces && global.ChessPieces.LABELS) || {
      p: "Pion",
      n: "Kuda",
      b: "Gajah",
      r: "Benteng",
      q: "Menteri",
      k: "Raja"
    };

    let description = "";
    if (firstMove.flags.indexOf("k") !== -1) {
      description = "Saran: Rokade Pendek (" + firstMove.from + " -> " + firstMove.to + ") [" + firstMove.san + "]";
    } else if (firstMove.flags.indexOf("q") !== -1) {
      description = "Saran: Rokade Panjang (" + firstMove.from + " -> " + firstMove.to + ") [" + firstMove.san + "]";
    } else if (firstMove.promotion) {
      const promoName = labels[firstMove.promotion] || firstMove.promotion.toUpperCase();
      description = "Saran: Promosi Pion " + firstMove.to + " ke " + promoName + " (" + firstMove.from + " -> " + firstMove.to + ") [" + firstMove.san + "]";
    } else {
      const pieceName = labels[firstMove.piece] || firstMove.piece;
      description = "Saran: " + pieceName + " " + firstMove.to + " (" + firstMove.from + " -> " + firstMove.to + ") [" + firstMove.san + "]";
    }

    return {
      firstMove: firstMove,
      sanLine: sanLine,
      description: description
    };
  }

  function validateLegalUci(fen, uci) {
    const parsed = parseUciMove(uci);
    if (!parsed || typeof Chess !== "function") return null;
    const sim = new Chess();
    if (!sim.load(fen)) return null;
    const moveObj = parsed.promotion
      ? { from: parsed.from, to: parsed.to, promotion: parsed.promotion }
      : { from: parsed.from, to: parsed.to };
    const result = sim.move(moveObj);
    if (!result) return null;
    return {
      uci: parsed.uci,
      from: result.from,
      to: result.to,
      promotion: result.promotion || null,
      san: result.san
    };
  }

  class ChessEngine {
    constructor(callbacks) {
      this.callbacks = callbacks || {};
      this.worker = null;
      this.uciOk = false;
      this.ready = false;
      this.failed = false;

      this.initTimer = null;
      this.uciRetryTimer = null;
      this.readyTimer = null;
      this.isReadyRetryTimer = null;

      this.msgCount = 0;
      this.lastMessages = [];
      this.sentCmds = [];
      this.availableOptions = new Set();

      this.currentMultiPv = 3;
      this.appliedMultiPv = null;
      this.searching = false;
      this.waitingForReady = false;
      this.searchSeq = 0;

      this.activeJob = null;
      this.queuedJob = null;
      this.evalCache = new Map();
    }

    init() {
      if (this.worker || this.failed) return;

      if (global.location && global.location.protocol === "file:") {
        this._fail(
          "Web Worker diblokir browser pada protokol file://. Buka aplikasi ini melalui GitHub Pages atau server HTTP lokal."
        );
        return;
      }

      if (typeof Worker !== "function") {
        this._fail("Browser ini tidak mendukung Web Worker yang dibutuhkan oleh Stockfish.");
        return;
      }

      try {
        this.worker = new Worker(WORKER_URL);
      } catch (err) {
        this._fail("Gagal memuat Stockfish Worker (" + WORKER_URL + "): " + err.message);
        return;
      }

      this.worker.onmessage = (event) => {
        this._handleMessage(event.data);
      };

      this.worker.onerror = (event) => {
        const parts = [];
        if (event && event.message) parts.push(event.message);
        if (event && event.filename) {
          parts.push(event.filename + (event.lineno ? ":" + event.lineno : ""));
        }
        const detail = parts.length
          ? parts.join(" @ ")
          : "File " + WORKER_URL + " tidak dapat dijalankan.";
        this._fail("Error Stockfish Worker: " + detail);
      };

      this.worker.onmessageerror = () => {
        this._fail("Gagal membaca pesan dari Stockfish Worker.");
      };

      this.initTimer = setTimeout(() => {
        this._handleTimeout();
      }, 20000);

      let retries = 0;
      this.uciRetryTimer = setInterval(() => {
        if (this.uciOk || this.ready || this.failed) {
          clearInterval(this.uciRetryTimer);
          this.uciRetryTimer = null;
          return;
        }
        retries += 1;
        if (retries <= 6) {
          this._post("uci");
        }
      }, 2000);

      this._emitState("init");
      this._post("uci");
    }

    _handleMessage(rawData) {
      const text = typeof rawData === "string" ? rawData : String(rawData || "");
      const lines = text.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        this.msgCount += 1;
        this.lastMessages.push(line);
        if (this.lastMessages.length > 5) {
          this.lastMessages.shift();
        }
        this._handleLine(line);
      }
    }

    async _handleTimeout() {
      if (this.ready || this.failed) return;

      const shortMsgs = this.lastMessages.map((m) => m.slice(0, 40)).join(" | ");
      const cmds = this.sentCmds.slice(-6).join(", ");
      const summary =
        "uciOk=" + this.uciOk +
        ", ready=" + this.ready +
        ", msgCount=" + this.msgCount +
        ", sent=[" + cmds + "]" +
        ", last=[" + (shortMsgs || "none") + "]";

      let fileInfo = "";
      try {
        const resp = await fetch(WORKER_URL, { cache: "no-store" });
        const buf = await resp.arrayBuffer();
        fileInfo = " | HTTP " + resp.status + ", bytes=" + buf.byteLength;
      } catch (err) {
        fileInfo = " | fetchErr=" + err.message;
      }

      if (this.ready || this.failed) return;
      this._fail("Timeout inisialisasi UCI (" + summary + fileInfo + ").");
    }

    _clearTimers() {
      if (this.initTimer) {
        clearTimeout(this.initTimer);
        this.initTimer = null;
      }
      if (this.uciRetryTimer) {
        clearInterval(this.uciRetryTimer);
        this.uciRetryTimer = null;
      }
      if (this.readyTimer) {
        clearTimeout(this.readyTimer);
        this.readyTimer = null;
      }
      if (this.isReadyRetryTimer) {
        clearTimeout(this.isReadyRetryTimer);
        this.isReadyRetryTimer = null;
      }
    }

    _post(command) {
      if (!this.worker || this.failed) return;
      this.sentCmds.push(command);
      if (this.sentCmds.length > 20) {
        this.sentCmds.shift();
      }
      try {
        this.worker.postMessage(command);
      } catch (err) {
        this._fail("Gagal mengirim perintah ke Stockfish: " + err.message);
      }
    }

    _fail(message) {
      this._clearTimers();
      this.failed = true;
      this.searching = false;
      this.waitingForReady = false;
      this.activeJob = null;
      this.queuedJob = null;
      if (this.callbacks.onError) {
        this.callbacks.onError(message);
      }
    }

    _emitState(state, extra) {
      if (this.callbacks.onState) {
        this.callbacks.onState(state, extra || {});
      }
    }

    getCached(fen) {
      return this.evalCache.get(fenKey(fen)) || null;
    }

    _storeCache(fen, entry) {
      const key = fenKey(fen);
      const prev = this.evalCache.get(key);
      if (!prev || entry.depth > prev.depth || (entry.depth === prev.depth && entry.multiPv >= prev.multiPv)) {
        this.evalCache.set(key, entry);
      }
      if (this.evalCache.size > 400) {
        const oldestKey = this.evalCache.keys().next().value;
        this.evalCache.delete(oldestKey);
      }
    }

    analyze(job) {
      if (this.failed) return 0;

      const normalizedFen = String(job.fen || "").trim();
      const depth = clamp(parseInt(job.depth, 10) || 12, 8, 18);
      const multiPv = job.multiPv === 1 ? 1 : 3;

      this.searchSeq += 1;
      const searchId = this.searchSeq;

      const nextJob = {
        searchId: searchId,
        fen: normalizedFen,
        turn: normalizedFen.split(/\s+/)[1] === "b" ? "b" : "w",
        depth: depth,
        multiPv: multiPv,
        purpose: job.purpose || "main",
        meta: job.meta || null,
        lines: new Map(),
        bestDepth: 0
      };

      this.queuedJob = nextJob;

      if (!this.ready) {
        return searchId;
      }

      if (this.searching) {
        this.activeJob = null;
        if (!this.waitingForReady) {
          this.waitingForReady = true;
          this._post("stop");
          this._post("isready");
        }
        return searchId;
      }

      if (!this.waitingForReady) {
        this._dispatchQueued();
      }

      return searchId;
    }

    cancel() {
      this.searchSeq += 1;
      this.queuedJob = null;
      this.activeJob = null;
      if (this.ready && this.searching && !this.waitingForReady) {
        this.waitingForReady = true;
        this._post("stop");
        this._post("isready");
      }
      return this.searchSeq;
    }

    _dispatchQueued() {
      if (!this.queuedJob || !this.ready || this.failed) return;
      const job = this.queuedJob;
      this.queuedJob = null;
      this.activeJob = job;
      this.searching = true;

      if (this.appliedMultiPv !== job.multiPv) {
        this.currentMultiPv = job.multiPv;
        this.appliedMultiPv = job.multiPv;
        if (this.availableOptions.size === 0 || this.availableOptions.has("MultiPV")) {
          this._post("setoption name MultiPV value " + job.multiPv);
        }
      }

      this._post("position fen " + job.fen);
      this._post("go depth " + job.depth);
      this._emitState("searching", {
        searchId: job.searchId,
        depth: 0,
        targetDepth: job.depth,
        purpose: job.purpose
      });
    }

    _handleLine(line) {
      if (!line) return;

      if (line.indexOf("option name ") === 0) {
        const optMatch = /^option name (.+?) type /.exec(line);
        if (optMatch) {
          this.availableOptions.add(optMatch[1].trim());
        }
        return;
      }

      if (line === "uciok") {
        if (!this.uciOk) {
          this.uciOk = true;
          if (this.uciRetryTimer) {
            clearInterval(this.uciRetryTimer);
            this.uciRetryTimer = null;
          }
          this.readyTimer = setTimeout(() => {
            if (!this.ready && !this.failed) {
              this._post("isready");
              this.isReadyRetryTimer = setTimeout(() => {
                if (!this.ready && !this.failed) {
                  this._post("isready");
                }
              }, 4000);
            }
          }, 50);
        }
        return;
      }

      if (line === "readyok") {
        if (!this.ready) {
          this.ready = true;
          this._clearTimers();
          this._emitState("ready");
          this.waitingForReady = false;
          this.searching = false;
          if (this.queuedJob) {
            this._dispatchQueued();
          }
          return;
        }
        if (this.waitingForReady) {
          this.waitingForReady = false;
          this.searching = false;
          if (this.queuedJob) {
            this._dispatchQueued();
          }
        }
        return;
      }

      if (line.indexOf("info ") === 0) {
        this._handleInfoLine(line);
        return;
      }

      if (line.indexOf("bestmove ") === 0) {
        this._handleBestMove(line);
      }
    }

    _handleInfoLine(line) {
      const job = this.activeJob;
      if (!job || this.waitingForReady) return;
      if (/\b(upperbound|lowerbound)\b/.test(line)) return;

      const depthMatch = /\bdepth\s+(\d+)/.exec(line);
      const scoreMatch = /\bscore\s+(cp|mate)\s+(-?\d+)/.exec(line);
      const pvMatch = /\bpv\s+(.+)$/.exec(line);

      if (!depthMatch || !scoreMatch || !pvMatch) return;

      const depth = parseInt(depthMatch[1], 10);
      const mpvMatch = /\bmultipv\s+(\d+)/.exec(line);
      const rank = mpvMatch ? parseInt(mpvMatch[1], 10) : 1;
      if (rank < 1 || rank > job.multiPv) return;

      const scoreType = scoreMatch[1];
      const rawScore = parseInt(scoreMatch[2], 10);
      const sign = job.turn === "b" ? -1 : 1;
      const scoreValue = rawScore * sign;

      const pvUci = pvMatch[1]
        .trim()
        .split(/\s+/)
        .filter((tok) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(tok));
      if (pvUci.length === 0) return;

      const firstLegal = validateLegalUci(job.fen, pvUci[0]);
      if (!firstLegal) return;

      const lineInfo = describePvLine(job.fen, pvUci, 6);
      if (!lineInfo.firstMove) return;

      const prevRank = job.lines.get(rank);
      if (prevRank && depth < prevRank.depth) return;

      const entry = {
        rank: rank,
        depth: depth,
        scoreType: scoreType,
        scoreValue: scoreValue,
        winWhite: scoreToWinWhite(scoreType, scoreValue),
        pvUci: pvUci,
        sanLine: lineInfo.sanLine,
        firstMove: lineInfo.firstMove,
        description: lineInfo.description
      };

      job.lines.set(rank, entry);
      if (depth > job.bestDepth) {
        job.bestDepth = depth;
      }

      const sortedLines = this._buildSortedLines(job);
      const topLine = sortedLines[0];
      if (!topLine) return;

      if (rank === 1 && depth >= 6) {
        this._storeCache(job.fen, {
          depth: topLine.depth,
          multiPv: sortedLines.length,
          scoreType: topLine.scoreType,
          scoreValue: topLine.scoreValue,
          winWhite: topLine.winWhite,
          bestMoveUci: topLine.firstMove.uci,
          bestMoveSan: topLine.firstMove.san,
          description: topLine.description,
          lines: sortedLines
        });
      }

      if (this.callbacks.onUpdate) {
        this.callbacks.onUpdate({
          searchId: job.searchId,
          fen: job.fen,
          purpose: job.purpose,
          meta: job.meta,
          depth: job.bestDepth,
          targetDepth: job.depth,
          lines: sortedLines,
          isFinal: false
        });
      }
    }

    _handleBestMove(line) {
      this.searching = false;
      const job = this.activeJob;
      if (!job || this.waitingForReady) {
        if (!this.waitingForReady && this.queuedJob) {
          this._dispatchQueued();
        }
        return;
      }

      const match = /^bestmove\s+([a-h][1-8][a-h][1-8][qrbn]?|\(none\))/.exec(line);
      const bmToken = match && match[1] !== "(none)" ? match[1] : null;
      const sortedLines = this._buildSortedLines(job);

      if (bmToken && sortedLines.length === 0) {
        const verified = validateLegalUci(job.fen, bmToken);
        if (verified) {
          const fallbackInfo = describePvLine(job.fen, [bmToken], 1);
          if (fallbackInfo.firstMove) {
            sortedLines.push({
              rank: 1,
              depth: job.bestDepth || 1,
              scoreType: "cp",
              scoreValue: 0,
              winWhite: 50,
              pvUci: [bmToken],
              sanLine: fallbackInfo.sanLine,
              firstMove: fallbackInfo.firstMove,
              description: fallbackInfo.description
            });
          }
        }
      }

      const topLine = sortedLines[0] || null;
      if (topLine) {
        this._storeCache(job.fen, {
          depth: Math.max(topLine.depth, job.bestDepth || 1),
          multiPv: sortedLines.length,
          scoreType: topLine.scoreType,
          scoreValue: topLine.scoreValue,
          winWhite: topLine.winWhite,
          bestMoveUci: topLine.firstMove.uci,
          bestMoveSan: topLine.firstMove.san,
          description: topLine.description,
          lines: sortedLines
        });
      }

      this.activeJob = null;

      if (this.callbacks.onComplete) {
        this.callbacks.onComplete({
          searchId: job.searchId,
          fen: job.fen,
          purpose: job.purpose,
          meta: job.meta,
          depth: job.bestDepth || job.depth,
          targetDepth: job.depth,
          bestMoveUci: topLine ? topLine.firstMove.uci : null,
          lines: sortedLines,
          isFinal: true
        });
      }

      if (this.queuedJob) {
        this._dispatchQueued();
      }
    }

    _buildSortedLines(job) {
      const result = [];
      for (let i = 1; i <= job.multiPv; i++) {
        const item = job.lines.get(i);
        if (item) result.push(item);
      }
      return result;
    }

    dispose() {
      this._clearTimers();
      if (this.worker) {
        this.worker.terminate();
        this.worker = null;
      }
    }
  }

  global.ChessEngine = ChessEngine;
  global.ChessEval = {
    fenKey: fenKey,
    scoreToWinWhite: scoreToWinWhite,
    formatEvalWhite: formatEvalWhite,
    validateLegalUci: validateLegalUci,
    describePvLine: describePvLine
  };
})(window);
