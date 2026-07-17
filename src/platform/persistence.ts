import { invoke, isTauri } from "@tauri-apps/api/core";

export type PersistenceRecordId = "profile" | "run";

interface PersistenceRecordConfig {
  cacheKey: string;
  legacyCacheKeys: string[];
}

export interface StoredEnvelope {
  value: string;
  updatedAt: number;
}

interface StoredRecordBundle {
  primary: StoredEnvelope | null;
  backup: StoredEnvelope | null;
}

export type PersistenceResolution =
  | { action: "delete-platform" }
  | { action: "platform-to-local"; record: StoredEnvelope }
  | { action: "local-to-platform"; record: StoredEnvelope }
  | { action: "none" };

export function resolvePersistenceConflict(
  local: StoredEnvelope | null,
  platformRecords: readonly StoredEnvelope[],
  deletedAt: number,
): PersistenceResolution {
  const platform = [...platformRecords].sort((left, right) => right.updatedAt - left.updatedAt)[0] ?? null;
  if (deletedAt > (platform?.updatedAt ?? 0)) return { action: "delete-platform" };
  if (platform && (!local || platform.updatedAt > local.updatedAt)) {
    return { action: "platform-to-local", record: platform };
  }
  if (local && (!platform || local.updatedAt > platform.updatedAt)) {
    return { action: "local-to-platform", record: local };
  }
  return { action: "none" };
}

const configs: Record<PersistenceRecordId, PersistenceRecordConfig> = {
  profile: {
    cacheKey: "palcraft.profile.v3",
    legacyCacheKeys: ["palcraft.profile.v2", "palcraft.profile.v1"],
  },
  run: {
    cacheKey: "palcraft.run.v2",
    legacyCacheKeys: ["palcraft.run.v1"],
  },
};

function timestampKey(config: PersistenceRecordConfig) {
  return `${config.cacheKey}.updated-at`;
}

function tombstoneKey(config: PersistenceRecordConfig) {
  return `${config.cacheKey}.deleted-at`;
}

function writeBrowserCache(config: PersistenceRecordConfig, value: string, updatedAt: number) {
  const temporaryKey = `${config.cacheKey}.tmp`;
  localStorage.setItem(temporaryKey, value);
  localStorage.setItem(config.cacheKey, localStorage.getItem(temporaryKey) ?? "");
  localStorage.setItem(timestampKey(config), String(updatedAt));
  localStorage.removeItem(tombstoneKey(config));
  localStorage.removeItem(temporaryKey);
  for (const legacyKey of config.legacyCacheKeys) localStorage.removeItem(legacyKey);
}

function readLocalTimestamp(config: PersistenceRecordConfig) {
  const value = Number(localStorage.getItem(timestampKey(config)) ?? 0);
  return Number.isFinite(value) ? value : 0;
}

export function readPersistenceRecord(id: PersistenceRecordId) {
  const config = configs[id];
  return localStorage.getItem(config.cacheKey)
    ?? config.legacyCacheKeys.map((key) => localStorage.getItem(key)).find((value) => value !== null)
    ?? null;
}

export function writePersistenceRecord(id: PersistenceRecordId, value: string) {
  const config = configs[id];
  const updatedAt = Date.now();
  writeBrowserCache(config, value, updatedAt);
  if (isTauri()) {
    void invoke("save_persistence_record", { key: id, value, updatedAt }).catch(() => {
      // Browser cache remains the immediate crash-safe fallback.
    });
  }
}

export function removePersistenceRecord(id: PersistenceRecordId) {
  const config = configs[id];
  const deletedAt = Date.now();
  for (const key of [config.cacheKey, `${config.cacheKey}.tmp`, timestampKey(config), ...config.legacyCacheKeys]) {
    localStorage.removeItem(key);
  }
  localStorage.setItem(tombstoneKey(config), String(deletedAt));
  if (isTauri()) {
    void invoke("remove_persistence_record", { key: id }).catch(() => {
      // A later valid write supersedes a stale platform copy.
    });
  }
}

export async function hydratePersistenceRecord(
  id: PersistenceRecordId,
  validate: (raw: string) => boolean,
) {
  if (!isTauri()) return;
  const config = configs[id];
  const localValue = readPersistenceRecord(id);
  const localValid = localValue !== null && validate(localValue);
  const localUpdatedAt = readLocalTimestamp(config);
  const localCandidate = localValid && localValue ? { value: localValue, updatedAt: localUpdatedAt } : null;
  const deletedAt = Number(localStorage.getItem(tombstoneKey(config)) ?? 0) || 0;

  try {
    const bundle = await invoke<StoredRecordBundle>("load_persistence_record", { key: id });
    const platformCandidates = [bundle.primary, bundle.backup]
      .filter((entry): entry is StoredEnvelope => entry !== null && validate(entry.value));
    const resolution = resolvePersistenceConflict(localCandidate, platformCandidates, deletedAt);

    if (resolution.action === "delete-platform") {
      await invoke("remove_persistence_record", { key: id });
    } else if (resolution.action === "platform-to-local") {
      writeBrowserCache(config, resolution.record.value, resolution.record.updatedAt);
    } else if (resolution.action === "local-to-platform") {
      await invoke("save_persistence_record", {
        key: id,
        value: resolution.record.value,
        updatedAt: resolution.record.updatedAt || Date.now(),
      });
    }
  } catch {
    // Tauri storage is a durable mirror; a valid browser cache can still boot the game.
  }
}
