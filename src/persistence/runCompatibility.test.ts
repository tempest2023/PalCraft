import { describe, expect, it } from "vitest";
import { gameContent } from "../content/gameContent";
import { hasPersistableOrders, RunSaveSchema } from "./runSave";
import { reconcileRunSave, selectionFromRun } from "./runCompatibility";

const savedRun = RunSaveSchema.parse({
  schemaVersion: 6,
  contentVersion: "content-older",
  sceneId: "wind-island",
  layoutVariantId: "layout-removed",
  routeId: "wind-island-route",
  rngState: 42,
  tick: 300,
  nextTier: 1,
  orders: [{ tier: 2, reward: 18, rewardMultiplier: 0.9 }],
  highestTier: 3,
  magnetCooldownTicks: 0,
  shakeCooldownTicks: 0,
  entities: [{ tier: 1, x: 360, y: 500, velocityX: 0, velocityY: 0, angle: 0, angularVelocity: 0 }],
  updatedAt: 1,
});

describe("run/content compatibility", () => {
  it("does not persist the transient empty-order animation state", () => {
    expect(hasPersistableOrders([])).toBe(false);
    expect(hasPersistableOrders([{ tier: 3, reward: 38 }])).toBe(true);
  });

  it("updates compatible content IDs and falls back from a removed layout", () => {
    const reconciled = reconcileRunSave(savedRun, {
      contentVersion: gameContent.version,
      routes: gameContent.routes,
      scenes: gameContent.scenes,
    });
    expect(reconciled?.contentVersion).toBe(gameContent.version);
    expect(reconciled?.layoutVariantId).toBe("meadow-open");
    expect(reconciled?.entities[0].rewardMultiplier).toBe(1);
  });

  it("abandons only a run whose route can no longer be resolved", () => {
    expect(reconcileRunSave({ ...savedRun, routeId: "removed-route" }, {
      contentVersion: gameContent.version,
      routes: gameContent.routes,
      scenes: gameContent.scenes,
    })).toBeNull();
  });

  it("turns a saved run into the exact selection needed by one-click continue", () => {
    expect(selectionFromRun(savedRun)).toEqual({
      sceneId: savedRun.sceneId,
      routeId: savedRun.routeId,
      seed: savedRun.rngState,
    });
    expect(selectionFromRun(null)).toBeNull();
  });
});
