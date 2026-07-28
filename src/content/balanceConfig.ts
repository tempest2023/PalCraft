import { z } from "zod";

const RouteGenerationWeightsSchema = z.object({
  sizeProgression: z.number().nonnegative(),
  themeCoherence: z.number().nonnegative(),
  silhouetteVariety: z.number().nonnegative(),
  rarityCurve: z.number().nonnegative(),
}).superRefine((weights, context) => {
  const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
  if (Math.abs(total - 1) > 0.000001) {
    context.addIssue({ code: "custom", message: "Route generation weights must sum to 1" });
  }
});

const nondecreasing = (values: readonly number[]) => values.every((value, index) => index === 0 || value >= values[index - 1]);
const nonincreasing = (values: readonly number[]) => values.every((value, index) => index === 0 || value <= values[index - 1]);

const LevelCurveSchema = z.array(z.number().nonnegative()).length(6);
const UpgradeCostCurveSchema = z.array(z.number().int().nonnegative()).length(5).refine(nondecreasing, {
  message: "Upgrade costs must be nondecreasing",
});

export const BalanceConfigSchema = z.object({
  routeCurves: z.object({
    renderDiameters: z.array(z.number().positive()).min(3),
    spawnWeights: z.array(z.number().nonnegative()).min(3),
  }).superRefine((curves, context) => {
    const lengths = [curves.renderDiameters.length, curves.spawnWeights.length];
    if (new Set(lengths).size !== 1) {
      context.addIssue({ code: "custom", message: "Route balance curves must have equal lengths" });
    }
  }),
  routeGenerationWeights: RouteGenerationWeightsSchema,
  routeDifficulty: z.object({
    easy: z.object({ score: z.number().nonnegative(), rewardMultiplier: z.number().positive() }),
    normal: z.object({ score: z.number().nonnegative(), rewardMultiplier: z.number().positive() }),
    hard: z.object({ score: z.number().nonnegative(), rewardMultiplier: z.number().positive() }),
  }),
  contentGate: z.object({
    runsPerCombination: z.number().int().positive(),
    minimumCompletionRate: z.number().min(0).max(1),
    maximumAverageSeconds: z.number().positive(),
    minimumAverageCoins: z.number().nonnegative(),
    maximumAverageCoins: z.number().positive(),
    maximumOverloadRunRate: z.number().min(0).max(1),
    maximumPeakEntities: z.number().int().positive(),
  }),
  economy: z.object({
    orderCoinsByTier: z.array(z.number().int().nonnegative()).length(7).refine(nondecreasing),
    orderMultipliersByLedgerLevel: LevelCurveSchema.refine(nondecreasing),
    doubleOrderChanceByLedgerLevel: LevelCurveSchema.refine(nondecreasing),
    mergeCoinsByTier: z.array(z.number().int().nonnegative()).length(7).refine(nondecreasing),
    mergeComboMultipliers: z.array(z.number().positive()).length(5).refine(nondecreasing),
    rerollCostsByLevel: z.array(z.number().int().nonnegative()).length(6).refine(nonincreasing),
    firstCompletionCoinsByCampaignOrder: z.array(z.number().int().nonnegative()).length(10).refine(nondecreasing),
    repeatCompletionCoinsByCampaignOrder: z.array(z.number().int().nonnegative()).length(10).refine(nondecreasing),
    upgradeCosts: z.object({
      "field-capacitor": UpgradeCostCurveSchema,
      "trade-ledger": UpgradeCostCurveSchema,
      "signal-lens": UpgradeCostCurveSchema,
      "magnet-coil": UpgradeCostCurveSchema,
      "shake-amplifier": UpgradeCostCurveSchema,
      "launcher-cooler": UpgradeCostCurveSchema,
    }),
  }).superRefine((economy, context) => {
    const expectedRepeats = economy.firstCompletionCoinsByCampaignOrder.map((value) => Math.round(value * 0.3));
    if (expectedRepeats.some((value, index) => value !== economy.repeatCompletionCoinsByCampaignOrder[index])) {
      context.addIssue({ code: "custom", path: ["repeatCompletionCoinsByCampaignOrder"], message: "Repeat completion rewards must equal 30% of first completion rewards" });
    }
  }),
});

export const balanceConfig = BalanceConfigSchema.parse({
  routeCurves: {
    renderDiameters: [64, 76, 90, 216, 260, 312, 376],
    spawnWeights: [62, 28, 10, 0, 0, 0, 0],
  },
  routeGenerationWeights: {
    sizeProgression: 0.4,
    themeCoherence: 0.3,
    silhouetteVariety: 0.18,
    rarityCurve: 0.12,
  },
  routeDifficulty: {
    easy: { score: 0.85, rewardMultiplier: 0.9 },
    normal: { score: 1, rewardMultiplier: 1 },
    hard: { score: 1.2, rewardMultiplier: 1.15 },
  },
  contentGate: {
    runsPerCombination: 20,
    minimumCompletionRate: 0.9,
    maximumAverageSeconds: 120,
    minimumAverageCoins: 80,
    maximumAverageCoins: 120,
    maximumOverloadRunRate: 0.5,
    maximumPeakEntities: 20,
  },
  economy: {
    orderCoinsByTier: [2, 5, 10, 20, 40, 85, 220],
    orderMultipliersByLedgerLevel: [1, 1.05, 1.1, 1.15, 1.2, 1.25],
    doubleOrderChanceByLedgerLevel: [0.08, 0.1, 0.12, 0.14, 0.16, 0.18],
    mergeCoinsByTier: [0, 0, 0, 1, 4, 12, 30],
    mergeComboMultipliers: [1, 1.15, 1.3, 1.45, 1.6],
    rerollCostsByLevel: [10, 8, 6, 5, 4, 3],
    firstCompletionCoinsByCampaignOrder: [100, 120, 150, 180, 220, 260, 320, 380, 460, 600],
    repeatCompletionCoinsByCampaignOrder: [30, 36, 45, 54, 66, 78, 96, 114, 138, 180],
    upgradeCosts: {
      "field-capacitor": [120, 200, 320, 480, 680],
      "trade-ledger": [140, 230, 360, 540, 750],
      "signal-lens": [80, 130, 200, 300, 430],
      "magnet-coil": [100, 170, 270, 410, 580],
      "shake-amplifier": [100, 170, 270, 410, 580],
      "launcher-cooler": [130, 210, 340, 510, 710],
    },
  },
});

export type BalanceConfig = z.infer<typeof BalanceConfigSchema>;
