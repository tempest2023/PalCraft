import { migrateRunSave } from "./runSave";
import { tryMigrateProfile } from "./profile";
import { hydratePersistenceRecord } from "../platform/persistence";

function parsesJson(raw: string) {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export async function hydratePlatformPersistence() {
  await Promise.all([
    hydratePersistenceRecord("profile", (raw) => tryMigrateProfile(parsesJson(raw)) !== null),
    hydratePersistenceRecord("run", (raw) => migrateRunSave(parsesJson(raw)) !== null),
  ]);
}
