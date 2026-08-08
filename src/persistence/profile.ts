import { z } from "zod";
import { readPersistenceRecord, writePersistenceRecord } from "../platform/persistence";
import { systemLanguage } from "../platform/language";
import { supportedLanguages, type Language } from "../seoLocalization";

export const UpgradeIdSchema = z.enum([
  "field-capacitor",
  "trade-ledger",
  "signal-lens",
  "magnet-coil",
  "shake-amplifier",
  "launcher-cooler",
]);

export type UpgradeId = z.infer<typeof UpgradeIdSchema>;

const UpgradeLevelsSchema = z.object({
  "field-capacitor": z.number().int().min(0).max(5).catch(0),
  "trade-ledger": z.number().int().min(0).max(5).catch(0),
  "signal-lens": z.number().int().min(0).max(5).catch(0),
  "magnet-coil": z.number().int().min(0).max(5).catch(0),
  "shake-amplifier": z.number().int().min(0).max(5).catch(0),
  "launcher-cooler": z.number().int().min(0).max(5).catch(0),
});

const PlayerSettingsSchema = z.object({
  language: z.enum(supportedLanguages).catch("zh-CN").default("zh-CN"),
  soundEnabled: z.boolean(),
  musicVolume: z.number().min(0).max(1).catch(1).default(1),
  hapticsEnabled: z.boolean(),
  reducedMotion: z.boolean(),
  highContrast: z.boolean(),
  analyticsEnabled: z.boolean().default(false),
  analyticsConsentAsked: z.boolean().default(false),
  developerHud: z.boolean().default(false),
  showSpawnPool: z.boolean().default(false),
  hardMode: z.boolean().default(false),
});

const TutorialProgressSchema = z.object({
  thrown: z.boolean(),
  merged: z.boolean(),
  delivered: z.boolean(),
  usedSkill: z.boolean(),
  dismissed: z.boolean(),
});

export const ProfileSchema = z.object({
  schemaVersion: z.literal(6),
  coins: z.number().int().min(0),
  totalCoinsEarned: z.number().int().min(0),
  bestTier: z.number().int().min(1),
  totalMerges: z.number().int().min(0),
  ordersCompleted: z.number().int().min(0),
  unlockedAchievementIds: z.array(z.string()),
  viewedAchievementIds: z.array(z.string()).default([]),
  routesCompleted: z.array(z.string()),
  completedSceneIds: z.array(z.string()).default([]),
  recentRouteIds: z.array(z.string()).max(4),
  routeBestTiers: z.record(z.string(), z.number().int().min(1)),
  discoveredPalIds: z.array(z.string()),
  homeStorySeen: z.boolean().default(false),
  upgrades: UpgradeLevelsSchema,
  tutorial: TutorialProgressSchema,
  settings: PlayerSettingsSchema,
});

export type Profile = z.infer<typeof ProfileSchema>;
export type PlayerSettings = z.infer<typeof PlayerSettingsSchema>;
export type TutorialEvent = "thrown" | "merged" | "delivered" | "usedSkill";

export const defaultProfile: Profile = {
  schemaVersion: 6,
  coins: 0,
  totalCoinsEarned: 0,
  bestTier: 1,
  totalMerges: 0,
  ordersCompleted: 0,
  unlockedAchievementIds: [],
  viewedAchievementIds: [],
  routesCompleted: [],
  completedSceneIds: [],
  recentRouteIds: [],
  routeBestTiers: {},
  discoveredPalIds: [],
  homeStorySeen: false,
  upgrades: {
    "field-capacitor": 0,
    "trade-ledger": 0,
    "signal-lens": 0,
    "magnet-coil": 0,
    "shake-amplifier": 0,
    "launcher-cooler": 0,
  },
  tutorial: {
    thrown: false,
    merged: false,
    delivered: false,
    usedSkill: false,
    dismissed: false,
  },
  settings: {
    language: "zh-CN",
    soundEnabled: true,
    musicVolume: 1,
    hapticsEnabled: true,
    reducedMotion: false,
    highContrast: false,
    analyticsEnabled: false,
    analyticsConsentAsked: false,
    developerHud: false,
    showSpawnPool: false,
    hardMode: false,
  },
};

export function createDefaultProfile(language: Language = systemLanguage()): Profile {
  const profile = structuredClone(defaultProfile);
  profile.settings.language = language;
  return profile;
}

export function tryMigrateProfile(input: unknown): Profile | null {
  const current = ProfileSchema.safeParse(input);
  return current.success ? current.data : null;
}

export function migrateProfile(input: unknown): Profile {
  return tryMigrateProfile(input) ?? createDefaultProfile();
}

export function loadProfile(): Profile {
  try {
    const raw = readPersistenceRecord("profile");
    if (!raw) return createDefaultProfile();
    const profile = migrateProfile(JSON.parse(raw));
    saveProfile(profile);
    return profile;
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: Profile) {
  const validated = ProfileSchema.parse(profile);
  writePersistenceRecord("profile", JSON.stringify(validated));
}

export function recordTutorialEvent(profile: Profile, event: TutorialEvent): Profile {
  if (profile.tutorial[event]) return profile;
  return { ...profile, tutorial: { ...profile.tutorial, [event]: true } };
}

export function recordEarnedCoins(profile: Profile, amount: number): Profile {
  if (amount <= 0) return profile;
  return {
    ...profile,
    coins: profile.coins + amount,
    totalCoinsEarned: profile.totalCoinsEarned + amount,
  };
}

export function tutorialComplete(profile: Profile) {
  return profile.tutorial.thrown && profile.tutorial.merged && profile.tutorial.delivered;
}
