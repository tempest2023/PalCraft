import { describe, expect, it } from "vitest";
import { dragonRoute, getScene, routes, scenes } from "../content/gameContent";
import {
  simulateBalanceMatrix,
  simulateBalanceRun,
  summarizeBalanceRuns,
} from "./balanceSimulation";

describe("headless balance simulation", () => {
  it("replays an identical result from the same seed", () => {
    const grassland = getScene("verdant-basin");
    expect(grassland).toBeDefined();
    const first = simulateBalanceRun(dragonRoute, grassland!, 42);
    const second = simulateBalanceRun(dragonRoute, grassland!, 42);
    expect(first).toEqual(second);
  });

  it("covers every approved scene, layout and route combination", () => {
    const summaries = simulateBalanceMatrix(routes, scenes, 40, 1234);
    const expectedCombinations = scenes.reduce((sum, scene) => sum + scene.approvedRouteIds.length * scene.layoutVariants.length, 0);
    expect(summaries).toHaveLength(expectedCombinations);
    expect(summaries.every((summary) => summary.completionRate >= 0.9)).toBe(true);
  });

  it("accounts for obstacle layouts in completion pacing", () => {
    const grassland = getScene("verdant-basin")!;
    const seeds = Array.from({ length: 200 }, (_, index) => index * 1741 + 31);
    const open = summarizeBalanceRuns(seeds.map((seed) => simulateBalanceRun(dragonRoute, grassland, seed, {}, grassland.layoutVariants[0])));
    const stones = summarizeBalanceRuns(seeds.map((seed) => simulateBalanceRun(dragonRoute, grassland, seed, {}, grassland.layoutVariants[1])));
    expect(stones.averageSeconds).toBeGreaterThan(open.averageSeconds);
  });

  it("makes disruptive biomes measurably harder than the baseline", () => {
    const grassland = getScene("verdant-basin")!;
    const volcano = getScene("ember-crater")!;
    const seeds = Array.from({ length: 300 }, (_, index) => index * 7919 + 17);
    const grassSummary = summarizeBalanceRuns(seeds.map((seed) => simulateBalanceRun(dragonRoute, grassland, seed)));
    const volcanoSummary = summarizeBalanceRuns(seeds.map((seed) => simulateBalanceRun(dragonRoute, volcano, seed)));
    expect(volcanoSummary.averageSeconds).toBeGreaterThan(grassSummary.averageSeconds);
    expect(volcanoSummary.overloadRunRate).toBeGreaterThan(grassSummary.overloadRunRate);
  });

  it("applies reward-zone economy modifiers in batch runs", () => {
    const grassland = getScene("verdant-basin")!;
    const worldTree = getScene("world-tree-crown")!;
    const seeds = Array.from({ length: 300 }, (_, index) => index * 3571 + 23);
    const grassSummary = summarizeBalanceRuns(seeds.map((seed) => simulateBalanceRun(dragonRoute, grassland, seed)));
    const worldTreeSummary = summarizeBalanceRuns(seeds.map((seed) => simulateBalanceRun(dragonRoute, worldTree, seed)));
    expect(worldTreeSummary.averageCoins).toBeGreaterThan(grassSummary.averageCoins);
  });
});
