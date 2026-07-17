import { describe, expect, it } from "vitest";
import { defaultProfile } from "../persistence/profile";
import { grasslandScene, routes } from "./gameContent";
import { nextSelectionSeed, recordRecentRoute, selectRuntimeRoute } from "./routeSelection";

describe("runtime route selection", () => {
  it("replays the same selection from the same seed", () => {
    const first = selectRuntimeRoute(grasslandScene, routes, defaultProfile, 42);
    const second = selectRuntimeRoute(grasslandScene, routes, defaultProfile, 42);
    expect(second.id).toBe(first.id);
  });

  it("does not immediately repeat the last route when alternatives exist", () => {
    const progress = { ...defaultProfile, recentRouteIds: ["dragon-ascent"] };
    for (let seed = 1; seed <= 40; seed += 1) {
      expect(selectRuntimeRoute(grasslandScene, routes, progress, seed).id).not.toBe("dragon-ascent");
    }
  });

  it("keeps a bounded, unique recent history and serializable seed", () => {
    let progress = structuredClone(defaultProfile);
    for (const routeId of ["a", "b", "c", "d", "e", "c"]) progress = recordRecentRoute(progress, routeId);
    expect(progress.recentRouteIds).toEqual(["c", "e", "d", "b"]);
    expect(nextSelectionSeed(42)).toBe(nextSelectionSeed(42));
  });
});
