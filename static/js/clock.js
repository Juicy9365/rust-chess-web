export class ChessClock {
  constructor(initialSeconds) {
    this.initialSeconds = initialSeconds;
    this.remaining = {
      white: initialSeconds,
      black: initialSeconds,
    };
    this.interval = null;
    this.lastTickMs = null;
    this.started = false;
    this.timeoutWinner = null;
  }

  reset() {
    this.stop();
    this.remaining.white = this.initialSeconds;
    this.remaining.black = this.initialSeconds;
    this.started = false;
    this.timeoutWinner = null;
  }

  format(side) {
    const safe = Math.max(0, Math.floor(this.remaining[side]));
    const mins = String(Math.floor(safe / 60)).padStart(2, "0");
    const secs = String(safe % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  startWhenWhiteMoves(previousTurn, nextTurn) {
    if (!this.started && previousTurn === "white" && nextTurn === "black") {
      this.started = true;
    }
  }

  hydrateFromState(state) {
    this.started = state.turn === "black" && state.status === "ongoing";
  }

  stop() {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    this.lastTickMs = null;
  }

  run(stateGetter, onTick) {
    this.stop();
    const state = stateGetter();
    if (!state || state.status !== "ongoing" || this.timeoutWinner || !this.started) {
      onTick();
      return;
    }

    this.lastTickMs = Date.now();
    this.interval = setInterval(() => {
      const liveState = stateGetter();
      if (!liveState || liveState.status !== "ongoing" || this.timeoutWinner || !this.started) {
        this.stop();
        onTick();
        return;
      }

      const now = Date.now();
      const elapsedSeconds = (now - this.lastTickMs) / 1000;
      this.lastTickMs = now;

      const side = liveState.turn;
      this.remaining[side] = Math.max(0, this.remaining[side] - elapsedSeconds);
      if (this.remaining[side] <= 0) {
        this.timeoutWinner = side === "white" ? "black" : "white";
        this.stop();
      }
      onTick();
    }, 250);

    onTick();
  }
}
