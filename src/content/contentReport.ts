import { z } from "zod";
import type { MergeRoute, SceneDefinition } from "./schemas";

const RouteContentReportSchema = z.object({
  id: z.string().min(1),
  displayName: z.string().min(1),
  difficulty: z.enum(["easy", "normal", "hard"]),
  difficultyScore: z.number().positive(),
  rewardMultiplier: z.number().positive(),
  sceneTags: z.array(z.string()),
  tierCount: z.number().int().positive(),
  terminalPalId: z.string().min(1),
  palIds: z.array(z.string()).min(1),
  renderDiameters: z.array(z.number().positive()).min(1),
  collisionRadii: z.array(z.number().positive()).min(1),
  deliveryValues: z.array(z.number().int().nonnegative()).min(1),
  spawnWeights: z.array(z.number().nonnegative()).min(1),
  assetCoverage: z.object({ available: z.number().int().nonnegative(), required: z.number().int().positive() }),
  warnings: z.array(z.string()),
});

export const ContentReportSchema = z.object({
  schemaVersion: z.literal(1),
  contentVersion: z.string().min(1),
  generatedAt: z.string().datetime(),
  routes: z.array(RouteContentReportSchema).min(1),
  scenes: z.array(z.object({
    id: z.string().min(1),
    displayName: z.string().min(1),
    layouts: z.number().int().positive(),
    approvedRouteIds: z.array(z.string()).min(1),
    modifierType: z.enum(["surface-friction", "flow-zone", "impulse-zone", "reward-zone"]),
  })).min(1),
});

export function buildContentReport(
  contentVersion: string,
  routes: readonly MergeRoute[],
  scenes: readonly SceneDefinition[],
  assetSpeciesIds: ReadonlySet<string>,
  generatedAt = new Date().toISOString(),
) {
  return ContentReportSchema.parse({
    schemaVersion: 1,
    contentVersion,
    generatedAt,
    routes: routes.map((route) => {
      const palIds = route.tiers.map((tier) => tier.palId);
      const missingAssets = [...new Set(palIds.filter((palId) => !assetSpeciesIds.has(palId)))];
      const warnings: string[] = [];
      if (missingAssets.length > 0) warnings.push(`missing-assets:${missingAssets.join(",")}`);
      if (!route.tiers.some((tier) => tier.spawnWeight > 0)) warnings.push("no-spawnable-tier");
      return {
        id: route.id,
        displayName: route.displayName,
        difficulty: route.difficulty,
        difficultyScore: route.difficultyScore,
        rewardMultiplier: route.rewardMultiplier,
        sceneTags: route.sceneTags,
        tierCount: route.tiers.length,
        terminalPalId: route.tiers[route.tiers.length - 1].palId,
        palIds,
        renderDiameters: route.tiers.map((tier) => tier.renderDiameter),
        collisionRadii: route.tiers.map((tier) => tier.collisionRadius),
        deliveryValues: route.tiers.map((tier) => tier.deliveryValue),
        spawnWeights: route.tiers.map((tier) => tier.spawnWeight),
        assetCoverage: { available: palIds.filter((palId) => assetSpeciesIds.has(palId)).length, required: palIds.length },
        warnings,
      };
    }),
    scenes: scenes.map((scene) => ({
      id: scene.id,
      displayName: scene.displayName,
      layouts: scene.layoutVariants.length,
      approvedRouteIds: scene.approvedRouteIds,
      modifierType: scene.modifier.type,
    })),
  });
}

export type ContentReport = z.infer<typeof ContentReportSchema>;
