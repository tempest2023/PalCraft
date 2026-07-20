import { z } from "zod";
import { readPersistenceRecord, removePersistenceRecord, writePersistenceRecord } from "../platform/persistence";

const SavedPalSchema = z.object({
  tier: z.number().int().positive(),
  x: z.number().finite(),
  y: z.number().finite(),
  velocityX: z.number().finite(),
  velocityY: z.number().finite(),
  angle: z.number().finite(),
  angularVelocity: z.number().finite(),
  rewardMultiplier: z.number().min(1).max(3).default(1),
  ageTicks: z.number().int().nonnegative().default(0),
});

const SavedOrderSchema = z.object({
  tier: z.number().int().positive(),
  reward: z.number().int().nonnegative(),
  doubleReward: z.boolean().default(false),
  ageTicks: z.number().int().nonnegative().default(0),
});

export const RunSaveSchema = z.object({
  schemaVersion: z.literal(5),
  contentVersion: z.string(),
  sceneId: z.string(),
  layoutVariantId: z.string().min(1),
  routeId: z.string(),
  rngState: z.number().int().nonnegative(),
  tick: z.number().int().nonnegative(),
  nextTier: z.number().int().positive(),
  orders: z.array(SavedOrderSchema).min(1).max(2),
  highestTier: z.number().int().positive(),
  ordersCompletedThisRun: z.number().int().nonnegative().default(0),
  coinsEarnedThisRun: z.number().int().nonnegative().default(0),
  mergeCounts: z.record(z.string(), z.number().int().nonnegative()).default({}),
  throwCooldownTicks: z.number().int().nonnegative().default(0),
  magnetCooldownTicks: z.number().int().nonnegative(),
  shakeCooldownTicks: z.number().int().nonnegative(),
  entities: z.array(SavedPalSchema).max(100),
  updatedAt: z.number().int().positive(),
});

const LegacyRunSaveV4Schema = RunSaveSchema.omit({ schemaVersion: true }).extend({
  schemaVersion: z.literal(4),
});

const LegacyRunSaveV3Schema = z.object({
  schemaVersion: z.literal(3),
  contentVersion: z.string(),
  sceneId: z.string(),
  layoutVariantId: z.string().min(1),
  routeId: z.string(),
  rngState: z.number().int().nonnegative(),
  tick: z.number().int().nonnegative(),
  nextTier: z.number().int().positive(),
  orderTiers: z.array(z.number().int().positive()).min(1).max(2),
  highestTier: z.number().int().positive(),
  magnetCooldownTicks: z.number().int().nonnegative(),
  shakeCooldownTicks: z.number().int().nonnegative(),
  entities: z.array(SavedPalSchema).max(100),
  updatedAt: z.number().int().positive(),
});

const LegacyRunSaveV2Schema = z.object({
  schemaVersion: z.literal(2),
  contentVersion: z.string(),
  sceneId: z.string(),
  routeId: z.string(),
  rngState: z.number().int().nonnegative(),
  tick: z.number().int().nonnegative(),
  nextTier: z.number().int().positive(),
  orderTiers: z.array(z.number().int().positive()).min(1).max(2),
  highestTier: z.number().int().positive(),
  magnetCooldownTicks: z.number().int().nonnegative(),
  shakeCooldownTicks: z.number().int().nonnegative(),
  entities: z.array(SavedPalSchema).max(100),
  updatedAt: z.number().int().positive(),
});

const LegacyRunSaveSchema = z.object({
  schemaVersion: z.literal(1),
  contentVersion: z.string(),
  sceneId: z.string(),
  routeId: z.string(),
  rngState: z.number().int().nonnegative(),
  tick: z.number().int().nonnegative(),
  nextTier: z.number().int().positive(),
  orderTier: z.number().int().positive(),
  highestTier: z.number().int().positive(),
  entities: z.array(SavedPalSchema).max(100),
  updatedAt: z.number().int().positive(),
});

export type RunSave = z.infer<typeof RunSaveSchema>;

export function hasPersistableOrders(orders: readonly unknown[]) {
  return orders.length > 0;
}

export function migrateRunSave(input: unknown): RunSave | null {
  const current = RunSaveSchema.safeParse(input);
  if (current.success) return current.data;
  const legacyV4 = LegacyRunSaveV4Schema.safeParse(input);
  if (legacyV4.success) return { ...legacyV4.data, schemaVersion: 5 };
  const legacyV3 = LegacyRunSaveV3Schema.safeParse(input);
  if (legacyV3.success) {
    const { orderTiers, ...rest } = legacyV3.data;
    return {
      ...rest,
      schemaVersion: 5,
      orders: orderTiers.map((tier) => ({ tier, reward: 0, doubleReward: false, ageTicks: 0 })),
      ordersCompletedThisRun: 0,
      coinsEarnedThisRun: 0,
      mergeCounts: {},
      throwCooldownTicks: 0,
    };
  }
  const legacyV2 = LegacyRunSaveV2Schema.safeParse(input);
  if (legacyV2.success) {
    const { orderTiers, ...rest } = legacyV2.data;
    return {
      ...rest,
      schemaVersion: 5,
      layoutVariantId: "legacy-default",
      orders: orderTiers.map((tier) => ({ tier, reward: 0, doubleReward: false, ageTicks: 0 })),
      ordersCompletedThisRun: 0,
      coinsEarnedThisRun: 0,
      mergeCounts: {},
      throwCooldownTicks: 0,
    };
  }
  const legacy = LegacyRunSaveSchema.safeParse(input);
  if (!legacy.success) return null;
  return {
    schemaVersion: 5,
    contentVersion: legacy.data.contentVersion,
    sceneId: legacy.data.sceneId,
    layoutVariantId: "legacy-default",
    routeId: legacy.data.routeId,
    rngState: legacy.data.rngState,
    tick: legacy.data.tick,
    nextTier: legacy.data.nextTier,
    orders: [{ tier: legacy.data.orderTier, reward: 0, doubleReward: false, ageTicks: 0 }],
    highestTier: legacy.data.highestTier,
    ordersCompletedThisRun: 0,
    coinsEarnedThisRun: 0,
    mergeCounts: {},
    throwCooldownTicks: 0,
    magnetCooldownTicks: 0,
    shakeCooldownTicks: 0,
    entities: legacy.data.entities,
    updatedAt: legacy.data.updatedAt,
  };
}

export function loadRunSave(): RunSave | null {
  try {
    const raw = readPersistenceRecord("run");
    if (!raw) return null;
    const migrated = migrateRunSave(JSON.parse(raw));
    if (!migrated) return null;
    saveRun(migrated);
    return migrated;
  } catch {
    return null;
  }
}

export function saveRun(run: RunSave) {
  const validated = RunSaveSchema.parse(run);
  writePersistenceRecord("run", JSON.stringify(validated));
}

export function clearRunSave() {
  removePersistenceRecord("run");
}
