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

export const BalanceConfigSchema = z.object({
  routeCurves: z.object({
    renderDiameters: z.array(z.number().positive()).min(3),
    deliveryValues: z.array(z.number().int().nonnegative()).min(3),
    spawnWeights: z.array(z.number().nonnegative()).min(3),
  }).superRefine((curves, context) => {
    const lengths = [curves.renderDiameters.length, curves.deliveryValues.length, curves.spawnWeights.length];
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
  mergeRules: z.object({
    maxImmediateRelativeSpeed: z.number().positive(),
    sustainedContactTicks: z.number().int().positive(),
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
    mergeCoinsPerTier: z.number().nonnegative(),
    firstRouteCompletionCoins: z.number().int().nonnegative(),
    repeatRouteCompletionCoins: z.number().int().nonnegative(),
    orderRewardPerLedgerLevel: z.number().min(0).max(1),
    upgradeCostGrowthPerLevel: z.number().nonnegative(),
  }),
});

export const balanceConfig = BalanceConfigSchema.parse({
  routeCurves: {
    renderDiameters: [64, 76, 90, 108, 130, 156, 188],
    deliveryValues: [8, 18, 38, 78, 160, 340, 888],
    spawnWeights: [62, 28, 10, 0, 0, 0, 0],
  },
  routeGenerationWeights: {
    sizeProgression: 0.4,
    themeCoherence: 0.3,
    silhouetteVariety: 0.18,
    rarityCurve: 0.12,
  },
  routeDifficulty: {
    easy: { score: 0.85, rewardMultiplier: 0.92 },
    normal: { score: 1, rewardMultiplier: 1 },
    hard: { score: 1.2, rewardMultiplier: 1.18 },
  },
  mergeRules: {
    maxImmediateRelativeSpeed: 7.5,
    sustainedContactTicks: 8,
  },
  contentGate: {
    runsPerCombination: 20,
    minimumCompletionRate: 0.9,
    maximumAverageSeconds: 120,
    minimumAverageCoins: 100,
    maximumAverageCoins: 400,
    maximumOverloadRunRate: 0.5,
    maximumPeakEntities: 20,
  },
  economy: {
    mergeCoinsPerTier: 1,
    firstRouteCompletionCoins: 180,
    repeatRouteCompletionCoins: 60,
    orderRewardPerLedgerLevel: 0.1,
    upgradeCostGrowthPerLevel: 0.85,
  },
});

export type BalanceConfig = z.infer<typeof BalanceConfigSchema>;
