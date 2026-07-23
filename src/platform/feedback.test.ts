import { describe, expect, it } from "vitest";
import { audioLifecycleAction, backgroundMusicGain } from "./feedback";

describe("background music gain", () => {
  it("raises both loops by 6 dB while preserving their loudness balance", () => {
    expect(backgroundMusicGain("menu", 1)).toBe(1.7);
    expect(backgroundMusicGain("game", 1)).toBe(0.34);
    expect(backgroundMusicGain("menu", 0.4)).toBeCloseTo(0.68);
    expect(backgroundMusicGain("game", 0.4)).toBeCloseTo(0.136);
  });

  it("clamps the player's volume multiplier", () => {
    expect(backgroundMusicGain("menu", -1)).toBe(0);
    expect(backgroundMusicGain("game", 2)).toBe(0.34);
  });
});

describe("audio lifecycle", () => {
  it("suspends all Web Audio playback when the app leaves the foreground", () => {
    expect(audioLifecycleAction(false, "running")).toBe("suspend");
    expect(audioLifecycleAction(false, "suspended")).toBe("none");
  });

  it("resumes a suspended context only after the app becomes active", () => {
    expect(audioLifecycleAction(true, "suspended")).toBe("resume");
    expect(audioLifecycleAction(true, "running")).toBe("none");
    expect(audioLifecycleAction(true, "closed")).toBe("none");
  });
});
