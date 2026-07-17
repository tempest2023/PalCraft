import { describe, expect, it } from "vitest";
import { BalanceConfigSchema, balanceConfig } from "./balanceConfig";

describe("BalanceConfigSchema", () => {
  it("keeps route curves aligned and generation weights normalized", () => {
    expect(balanceConfig.routeCurves.renderDiameters).toHaveLength(7);
    expect(Object.values(balanceConfig.routeGenerationWeights).reduce((sum, value) => sum + value, 0)).toBeCloseTo(1);
  });

  it("rejects drifting curve lengths and scoring totals", () => {
    expect(BalanceConfigSchema.safeParse({
      routeCurves: {
        renderDiameters: [64, 96, 128],
        deliveryValues: [8, 18, 38, 78],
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
