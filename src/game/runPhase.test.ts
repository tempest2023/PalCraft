import { describe, expect, it } from "vitest";
import { RunPhaseState } from "./runPhase";

describe("RunPhaseState", () => {
  it("keeps play, aim, pause and resume transitions mutually exclusive", () => {
    const state = new RunPhaseState();
    expect(state.phase).toBe("loading");
    expect(state.beginAim()).toBe(false);
    expect(state.markReady()).toBe(true);
    expect(state.start()).toBe(true);
    expect(state.beginAim()).toBe(true);
    expect(state.phase).toBe("aiming");
    expect(state.pause()).toBe(true);
    expect(state.acceptsCommands).toBe(false);
    expect(state.resume()).toBe(true);
    expect(state.phase).toBe("resolving");
  });

  it("models recoverable overload and terminal completion explicitly", () => {
    const state = new RunPhaseState();
    state.markReady();
    state.start();
    expect(state.enterOverload()).toBe(true);
    expect(state.phase).toBe("overload");
    expect(state.recoverOverload()).toBe(true);
    expect(state.complete()).toBe(true);
    expect(state.phase).toBe("completed");
    expect(state.resume()).toBe(false);
  });
});
