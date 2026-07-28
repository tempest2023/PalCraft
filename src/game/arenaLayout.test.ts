import { describe, expect, it } from "vitest";
import { WORLD_HEIGHT } from "./constants";
import {
  aimGuideLengthForArena,
  launchPowerScaleForLauncher,
  launcherVisualDiameterForDock,
  launcherWorldX,
  launcherWorldY,
  responsiveArenaMetrics,
} from "./arenaLayout";

describe("responsive arena layout", () => {
  it("extends a tall arena to the host bottom without changing horizontal scale", () => {
    const metrics = responsiveArenaMetrics(390, 714);

    expect(metrics.scale).toBeCloseTo(390 / 720);
    expect(metrics.canvasWidth).toBeCloseTo(390);
    expect(metrics.canvasHeight).toBeCloseTo(714);
    expect(metrics.worldHeight).toBeGreaterThan(WORLD_HEIGHT);
  });

  it("keeps the base world on short and landscape hosts", () => {
    const metrics = responsiveArenaMetrics(760, 430);

    expect(metrics.worldHeight).toBe(WORLD_HEIGHT);
    expect(metrics.canvasHeight).toBeCloseTo(430);
    expect(metrics.canvasWidth).toBeLessThan(760);
  });

  it("maps the DOM launcher center onto the same world-space baseline", () => {
    const metrics = responsiveArenaMetrics(390, 714);
    const launcherY = launcherWorldY(metrics, 668);

    expect(launcherY * metrics.scale).toBeCloseTo(668);
  });

  it("maps the DOM launcher center onto the exact world-space horizontal origin", () => {
    const portrait = responsiveArenaMetrics(390, 714);
    expect(launcherWorldX(portrait, 390, 195)).toBeCloseTo(360);

    const landscape = responsiveArenaMetrics(760, 430);
    expect(launcherWorldX(landscape, 760, 380)).toBeCloseTo(360);
  });

  it("uses the authored launcher position only until a DOM measurement is available", () => {
    const metrics = responsiveArenaMetrics(390, 714);
    expect(launcherWorldX(metrics, 390, undefined, 332)).toBe(332);
    expect(launcherWorldX(metrics, 390, 195, 332)).toBeCloseTo(360);
  });

  it("increases launch power as the responsive launcher moves farther from the danger zone", () => {
    expect(launchPowerScaleForLauncher(1036)).toBe(1);
    expect(launchPowerScaleForLauncher(1236)).toBeGreaterThan(1.2);
  });

  it("keeps the aim guide at 85% of the responsive game area", () => {
    expect(aimGuideLengthForArena(1120)).toBe(952);
    expect(aimGuideLengthForArena(1400)).toBe(1190);
  });

  it("keeps the launcher graphic fully behind the next-Pal control", () => {
    expect(launcherVisualDiameterForDock(72)).toBe(52);
    expect(launcherVisualDiameterForDock(64)).toBe(44);
  });
});
