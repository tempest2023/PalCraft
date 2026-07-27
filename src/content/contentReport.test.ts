import { describe, expect, it } from "vitest";
import { gameContent } from "./gameContent";
import { buildContentReport } from "./contentReport";

describe("content report", () => {
  it("records route curves, difficulty, scene compatibility and asset coverage", () => {
    const assetIds = new Set(gameContent.routes.flatMap((route) => route.tiers.map((tier) => tier.palId)));
    const report = buildContentReport(
      gameContent.version,
      gameContent.routes,
      gameContent.scenes,
      assetIds,
      "2026-07-17T00:00:00.000Z",
    );
    expect(report.routes).toHaveLength(10);
    expect(report.routes[0].renderDiameters).toHaveLength(7);
    expect(report.routes[0].rewardMultiplier).toBe(0.9);
    expect(report.economy.totalUpgradeCost).toBe(9920);
    expect(report.routes[0].assetCoverage).toEqual({ available: 7, required: 7 });
    expect(report.routes[0].warnings).toEqual([]);
    expect(report.scenes.find((scene) => scene.id === "world-tree")?.approvedRouteIds).toHaveLength(1);
  });

  it("makes missing route assets visible as report warnings", () => {
    const report = buildContentReport(
      gameContent.version,
      [gameContent.routes[0]],
      [gameContent.scenes[0]],
      new Set(["lamball"]),
      "2026-07-17T00:00:00.000Z",
    );
    expect(report.routes[0].warnings[0]).toMatch(/^missing-assets:/);
  });
});
