import { z } from "zod";

export const PalTierSchema = z.object({
  tier: z.number().int().min(1),
  palId: z.string().min(1),
  displayName: z.string().min(1),
  epithet: z.string().min(1),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  renderDiameter: z.number().positive(),
  collisionRadius: z.number().positive(),
  density: z.number().positive(),
  frictionAir: z.number().min(0).max(1),
  restitution: z.number().min(0).max(1),
  spawnWeight: z.number().min(0),
  rarity: z.number().int().min(1).max(5),
});

export const RouteSchema = z.object({
  id: z.string().min(1),
  displayName: z.string().min(1),
  description: z.string().min(1),
  sceneTags: z.array(z.string()).min(1),
  difficulty: z.enum(["easy", "normal", "hard"]),
  difficultyScore: z.number().nonnegative(),
  rewardMultiplier: z.number().positive(),
  tiers: z.array(PalTierSchema).min(3),
});

export const SceneVisualLayerSchema = z.object({
  kind: z.enum(["disc", "bar", "diamond"]),
  count: z.number().int().min(1).max(48),
  size: z.tuple([z.number().positive(), z.number().positive()]),
  region: z.object({
    x: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]),
    y: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]),
  }),
  colorRole: z.enum(["sky", "ground", "boundary", "accent"]),
  opacity: z.number().min(0.02).max(0.8),
  rotation: z.number().optional().default(0),
}).superRefine((layer, context) => {
  if (layer.size[0] > layer.size[1]) {
    context.addIssue({ code: "custom", path: ["size"], message: "Visual layer size must be ascending" });
  }
  if (layer.region.x[0] > layer.region.x[1] || layer.region.y[0] > layer.region.y[1]) {
    context.addIssue({ code: "custom", path: ["region"], message: "Visual layer region must be ascending" });
  }
});

export const SceneUnlockSchema = z.object({
  minCompletedRoutes: z.number().int().min(0).max(64).default(0),
  minBestTier: z.number().int().min(1).max(15).default(1),
});

const RectangleGeometrySchema = z.object({
  shape: z.literal("rectangle"),
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().positive(),
  height: z.number().positive(),
  angle: z.number().finite().default(0),
});

const CircleGeometrySchema = z.object({
  shape: z.literal("circle"),
  x: z.number().finite(),
  y: z.number().finite(),
  radius: z.number().positive(),
});

export const ZoneGeometrySchema = z.discriminatedUnion("shape", [RectangleGeometrySchema, CircleGeometrySchema]);

export const StaticBodySchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  geometry: ZoneGeometrySchema,
  colorRole: z.enum(["sky", "ground", "boundary", "accent"]),
  friction: z.number().min(0).max(1).default(0.16),
  restitution: z.number().min(0).max(1).default(0.48),
});

export const SensorZoneSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  kind: z.enum(["delivery", "danger", "modifier"]),
  geometry: ZoneGeometrySchema,
});

export const LayoutVariantSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  displayName: z.string().min(1),
  weight: z.number().positive().default(1),
  launcher: z.object({ x: z.number().finite(), y: z.number().finite() }),
  staticBodies: z.array(StaticBodySchema).max(8).default([]),
  sensorZones: z.array(SensorZoneSchema).min(3),
}).superRefine((layout, context) => {
  const ids = new Set<string>();
  for (const body of layout.staticBodies) {
    if (ids.has(body.id)) context.addIssue({ code: "custom", path: ["staticBodies"], message: `Duplicate layout body ID: ${body.id}` });
    ids.add(body.id);
  }
  for (const zone of layout.sensorZones) {
    if (ids.has(zone.id)) context.addIssue({ code: "custom", path: ["sensorZones"], message: `Duplicate layout zone ID: ${zone.id}` });
    ids.add(zone.id);
  }
  for (const kind of ["delivery", "danger", "modifier"] as const) {
    if (layout.sensorZones.filter((zone) => zone.kind === kind).length !== 1) {
      context.addIssue({ code: "custom", path: ["sensorZones"], message: `Layout requires exactly one ${kind} zone` });
    }
  }
});

export const SceneSchema = z.object({
  id: z.string().min(1),
  displayName: z.string().min(1),
  subtitle: z.string().min(1),
  description: z.string().min(1),
  biomeTags: z.array(z.string()).min(1),
  unlock: SceneUnlockSchema,
  approvedRouteIds: z.array(z.string()).min(1),
  recommendedRouteId: z.string().min(1),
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
  palette: z.object({
    sky: z.string(),
    ground: z.string(),
    boundary: z.string(),
    accent: z.string(),
  }),
  visualLayers: z.array(SceneVisualLayerSchema).min(1).max(6),
  defaultLayoutVariantId: z.string().min(1),
  layoutVariants: z.array(LayoutVariantSchema).min(1),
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
}).superRefine((scene, context) => {
  const layoutIds = new Set(scene.layoutVariants.map((layout) => layout.id));
  if (layoutIds.size !== scene.layoutVariants.length) {
    context.addIssue({ code: "custom", path: ["layoutVariants"], message: "Scene layout IDs must be unique" });
  }
  if (!layoutIds.has(scene.defaultLayoutVariantId)) {
    context.addIssue({ code: "custom", path: ["defaultLayoutVariantId"], message: "Default layout must exist in layoutVariants" });
  }
  for (const [index, layout] of scene.layoutVariants.entries()) {
    if (!layout.sensorZones.some((zone) => zone.kind === "modifier" && zone.id === scene.modifier.zoneId)) {
      context.addIssue({ code: "custom", path: ["layoutVariants", index, "sensorZones"], message: "Layout modifier zone must match scene modifier.zoneId" });
    }
  }
});

export type PalTier = z.infer<typeof PalTierSchema>;
export type MergeRoute = z.infer<typeof RouteSchema>;
export type SceneDefinition = z.infer<typeof SceneSchema>;
export type SceneVisualLayer = z.infer<typeof SceneVisualLayerSchema>;
export type SceneUnlock = z.infer<typeof SceneUnlockSchema>;
export type LayoutVariant = z.infer<typeof LayoutVariantSchema>;
export type StaticBody = z.infer<typeof StaticBodySchema>;
export type SensorZone = z.infer<typeof SensorZoneSchema>;
export type ZoneGeometry = z.infer<typeof ZoneGeometrySchema>;
