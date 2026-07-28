import { describe, expect, it } from "vitest";
import { dragonRoute, getScene, stormRoute } from "../content/gameContent";
import { runPhysicsSoak } from "./physicsSoak";

describe("Matter.js long-run stability", () => {
  it("is deterministic for an identical scene, layout and seed", () => {
    const scene = getScene("wind-island")!;
    const layout = scene.layoutVariants[1];
    const first = runPhysicsSoak(dragonRoute, scene, layout, 0x50414c, { ticks: 12_000 });
    const second = runPhysicsSoak(dragonRoute, scene, layout, 0x50414c, { ticks: 12_000 });
    expect(second).toEqual(first);
  });

  it("survives ten simulated minutes in a disruptive impulse-zone layout", () => {
    const scene = getScene("fallen-realm")!;
    const layout = scene.layoutVariants[1];
    const result = runPhysicsSoak(stormRoute, scene, layout, 0xfe7b0a, {
      ticks: 36_000,
      spawnEveryTicks: 300,
      maximumDynamicBodies: 20,
    });
    expect(result.simulatedMinutes).toBe(10);
    expect(result.nonFiniteStates).toBe(0);
    expect(result.escapedBodies).toBe(0);
    // Zero recoveries are valid at realistic single-run density. Keep an upper
    // budget so alternating impulses still cannot create a runaway recovery loop.
    const recoveryEventBudget = Math.ceil((result.spawned + result.merges) * 1.5);
    expect(result.boundaryRecoveries).toBeLessThanOrEqual(recoveryEventBudget);
    expect(result.saveCheckpoints).toBe(120);
    expect(result.saveValidationFailures).toBe(0);
    expect(result.peakDynamicBodies).toBeLessThanOrEqual(20);
    expect(result.merges).toBeGreaterThan(0);
  }, 5_000);
});
