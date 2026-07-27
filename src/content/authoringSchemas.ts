import { z } from "zod";
import { LayoutVariantSchema, SceneUnlockSchema, SceneVisualLayerSchema } from "./schemas";

export const PalAuthoringSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  displayName: z.string().min(1),
  epithet: z.string().min(1),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  tags: z.array(z.string()).min(1),
  gameplay: z.object({
    sizeScore: z.number().min(0).max(1),
    massClass: z.enum(["light", "normal", "heavy"]),
    shapeClass: z.enum(["round", "wide", "tall"]),
    rarity: z.number().int().min(1).max(5),
  }),
});

export const RouteAuthoringSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  displayName: z.string().min(1),
  description: z.string().min(1),
  sceneTags: z.array(z.string()).min(1),
  difficulty: z.enum(["easy", "normal", "hard"]),
  tierCount: z.number().int().min(3).max(15).default(7),
  terminalPalId: z.string().min(1),
  mode: z.enum(["fixed", "generated"]),
  densityScale: z.number().positive().default(1),
  bounceOffset: z.number().min(-0.2).max(0.2).default(0),
  fixedPalIds: z.array(z.string()).optional(),
  epithetOverrides: z.record(z.string(), z.string()).default({}),
  constraints: z.object({
    requiredTags: z.array(z.string()).default([]),
    excludedPalIds: z.array(z.string()).default([]),
    maxSizeRegression: z.number().min(0).max(1).default(0.1),
    duplicatePolicy: z.enum(["forbid", "allow-variant"]).default("forbid"),
    difficultyBand: z.enum(["easy", "normal", "hard"]),
  }).optional(),
}).superRefine((route, context) => {
  if (route.mode === "fixed" && route.fixedPalIds?.length !== route.tierCount) {
    context.addIssue({ code: "custom", path: ["fixedPalIds"], message: "fixed routes must provide exactly tierCount pal IDs" });
  }
  if (route.mode === "generated" && !route.constraints) {
    context.addIssue({ code: "custom", path: ["constraints"], message: "generated routes require constraints" });
  }
});

export const SceneAuthoringSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  displayName: z.string().min(1),
  subtitle: z.string().min(1),
  description: z.string().min(1),
  biomeTags: z.array(z.string()).min(1),
  unlock: SceneUnlockSchema,
  palette: z.object({
    sky: z.string(),
    ground: z.string(),
    boundary: z.string(),
    accent: z.string(),
  }),
  visualLayers: z.array(SceneVisualLayerSchema).min(1).max(6),
  layoutVariants: z.array(LayoutVariantSchema).min(1),
  defaultLayoutVariantId: z.string().min(1),
  campaign: z.object({
    kind: z.enum(["mainline", "dlc"]),
    order: z.number().int().positive(),
    sphereAsset: z.string().regex(/^[a-z0-9-]+$/),
    targetOrders: z.number().int().positive(),
    firstCompletionCoins: z.number().int().nonnegative(),
    repeatCompletionCoins: z.number().int().nonnegative(),
    story: z.string().min(1),
    victoryStory: z.string().min(1),
    available: z.boolean().default(true),
  }),
  routePolicy: z.object({
    mode: z.enum(["explicit", "tagged"]),
    routeIds: z.array(z.string()).default([]),
    requiredRouteTags: z.array(z.string()).default([]),
    excludedRouteIds: z.array(z.string()).default([]),
    recommendedRouteId: z.string().min(1),
  }),
  modifier: z.object({
    type: z.enum(["surface-friction", "flow-zone", "impulse-zone", "reward-zone"]),
    zoneId: z.string(),
    label: z.string().min(1),
    activationMessage: z.string().min(1).optional(),
    strength: z.number().min(0.5).max(1.5),
    direction: z.tuple([z.number(), z.number()]).optional(),
    intervalTicks: z.number().int().positive().optional(),
    alternateDirection: z.boolean().default(false),
  }),
});

export type PalAuthoring = z.infer<typeof PalAuthoringSchema>;
export type RouteAuthoring = z.infer<typeof RouteAuthoringSchema>;
export type SceneAuthoring = z.infer<typeof SceneAuthoringSchema>;
