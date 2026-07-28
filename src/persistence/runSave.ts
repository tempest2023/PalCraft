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
  rewardMultiplier: z.number().positive(),
  doubleReward: z.boolean().default(false),
  ageTicks: z.number().int().nonnegative().default(0),
});

export const RunSaveSchema = z.object({
  schemaVersion: z.literal(6),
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

export type RunSave = z.infer<typeof RunSaveSchema>;

export function hasPersistableOrders(orders: readonly unknown[]) {
  return orders.length > 0;
}

export function migrateRunSave(input: unknown): RunSave | null {
  const current = RunSaveSchema.safeParse(input);
  return current.success ? current.data : null;
}

export function loadRunSave(): RunSave | null {
  try {
    const raw = readPersistenceRecord("run");
    if (!raw) return null;
    const migrated = migrateRunSave(JSON.parse(raw));
    if (!migrated) {
      clearRunSave();
      return null;
    }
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
