export type RunPhase = "loading" | "ready" | "aiming" | "resolving" | "paused" | "overload" | "completed";

export class RunPhaseState {
  private current: RunPhase = "loading";

  get phase() {
    return this.current;
  }

  markReady() {
    if (this.current !== "loading") return false;
    this.current = "ready";
    return true;
  }

  start() {
    if (this.current !== "ready" && this.current !== "completed") return false;
    this.current = "resolving";
    return true;
  }

  beginAim() {
    if (this.current !== "resolving") return false;
    this.current = "aiming";
    return true;
  }

  finishAim() {
    if (this.current !== "aiming") return false;
    this.current = "resolving";
    return true;
  }

  pause() {
    if (!["aiming", "resolving", "overload"].includes(this.current)) return false;
    this.current = "paused";
    return true;
  }

  resume() {
    if (this.current !== "paused") return false;
    this.current = "resolving";
    return true;
  }

  enterOverload() {
    if (this.current !== "resolving") return false;
    this.current = "overload";
    return true;
  }

  recoverOverload() {
    if (this.current !== "overload") return false;
    this.current = "resolving";
    return true;
  }

  complete() {
    if (["loading", "ready", "completed"].includes(this.current)) return false;
    this.current = "completed";
    return true;
  }

  restart() {
    this.current = "resolving";
  }

  get hasStarted() {
    return !["loading", "ready"].includes(this.current);
  }

  get acceptsCommands() {
    return this.current === "resolving" || this.current === "aiming";
  }

  get advancesWorld() {
    return this.current === "resolving" || this.current === "aiming" || this.current === "overload";
  }
}
