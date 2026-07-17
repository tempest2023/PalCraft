import { describe, expect, it } from "vitest";
import { RenderRecoveryState } from "./renderRecovery";

describe("WebGL render recovery", () => {
  it("pauses an active run and resumes only after a matching restore", () => {
    const recovery = new RenderRecoveryState();
    expect(recovery.lose(false, 4)).toMatchObject({ changed: true, shouldPause: true });
    expect(recovery.isLost).toBe(true);
    expect(recovery.lose(false, 4).changed).toBe(false);
    expect(recovery.restore(4)).toMatchObject({ changed: true, shouldResume: true });
    expect(recovery.isLost).toBe(false);
  });

  it("preserves a deliberate pause that occurs while the context is lost", () => {
    const recovery = new RenderRecoveryState();
    recovery.lose(false, 7);
    expect(recovery.restore(8).shouldResume).toBe(false);
  });

  it("does not resume a run that was already paused before context loss", () => {
    const recovery = new RenderRecoveryState();
    expect(recovery.lose(true, 3).shouldPause).toBe(false);
    expect(recovery.restore(3).shouldResume).toBe(false);
  });
});
