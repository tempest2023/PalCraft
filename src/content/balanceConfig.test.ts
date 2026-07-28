import { describe, expect, it } from "vitest";
import { BalanceConfigSchema, balanceConfig } from "./balanceConfig";

describe("BalanceConfigSchema", () => {
  it("keeps route curves aligned and generation weights normalized", () => {
    expect(balanceConfig.routeCurves.renderDiameters).toHaveLength(7);
    expect(balanceConfig.routeCurves.renderDiameters.slice(0, 3)).toEqual([64, 76, 90]);
    expect(balanceConfig.routeCurves.renderDiameters.slice(3)).toEqual([216, 260, 312, 376]);
    expect(Object.values(balanceConfig.routeGenerationWeights).reduce((sum, value) => sum + value, 0)).toBeCloseTo(1);
    expect(balanceConfig.economy).toMatchObject({
      orderCoinsByTier: [2, 5, 10, 20, 40, 85, 220],
      mergeCoinsByTier: [0, 0, 0, 1, 4, 12, 30],
      rerollCostsByLevel: [10, 8, 6, 5, 4, 3],
    });
    expect(balanceConfig.contentGate).toMatchObject({
      minimumAverageCoins: 80,
      maximumAverageCoins: 120,
    });
  });

  it("rejects drifting curve lengths and scoring totals", () => {
    expect(BalanceConfigSchema.safeParse({
      routeCurves: {
        renderDiameters: [64, 96, 128],
        spawnWeights: [70, 30, 0],
      },
      routeGenerationWeights: {
        sizeProgression: 0.4,
        themeCoherence: 0.4,
        silhouetteVariety: 0.4,
        rarityCurve: 0.4,
      },
    }).success).toBe(false);
  });
});
