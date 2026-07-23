import { describe, expect, it } from "vitest";
import { createDefaultProfile, defaultProfile, migrateProfile, recordEarnedCoins } from "./profile";

describe("profile migration", () => {
  it("starts a new player with no coins", () => {
    expect(defaultProfile.coins).toBe(0);
  });

  it("creates a new profile with the detected system language", () => {
    expect(createDefaultProfile("zh-CN").settings.language).toBe("zh-CN");
    expect(createDefaultProfile("ja-JP").settings.language).toBe("ja-JP");
    expect(createDefaultProfile("en-US").settings.language).toBe("en-US");
  });

  it("preserves old 玉藻狐 discoveries when gumoss becomes the 叶泥泥 ID", () => {
    const legacyProfile = {
      ...structuredClone(defaultProfile),
      schemaVersion: 3,
      discoveredPalIds: ["lifmunk", "gumoss", "gumoss"],
    };

    const migrated = migrateProfile(legacyProfile);

    expect(migrated.schemaVersion).toBe(5);
    expect(migrated.discoveredPalIds).toEqual(["lifmunk", "vixy"]);
    expect(migrated.discoveredPalIds).not.toContain("gumoss");
  });

  it("adds the default music volume to profiles saved before volume controls existed", () => {
    const profile = structuredClone(defaultProfile);
    const { musicVolume: _musicVolume, ...legacySettings } = profile.settings;
    const savedProfile = { ...profile, settings: legacySettings };

    expect(migrateProfile(savedProfile).settings.musicVolume).toBe(1);
  });

  it("adds Chinese as the default language to older profiles", () => {
    const profile = structuredClone(defaultProfile);
    const { language: _language, ...legacySettings } = profile.settings;
    const savedProfile = { ...profile, settings: legacySettings };

    expect(migrateProfile(savedProfile).settings.language).toBe("zh-CN");
  });

  it("migrates v4 progress into the achievement-aware profile", () => {
    const legacy = structuredClone(defaultProfile) as Record<string, unknown>;
    legacy.schemaVersion = 4;
    legacy.coins = 840;
    delete legacy.totalCoinsEarned;
    delete legacy.unlockedAchievementIds;
    delete legacy.viewedAchievementIds;

    const migrated = migrateProfile(legacy);

    expect(migrated.schemaVersion).toBe(5);
    expect(migrated.totalCoinsEarned).toBe(840);
    expect(migrated.unlockedAchievementIds).toEqual([]);
    expect(migrated.viewedAchievementIds).toEqual([]);
  });

  it("adds empty viewed-achievement state to existing v5 profiles", () => {
    const saved = structuredClone(defaultProfile) as Record<string, unknown>;
    delete saved.viewedAchievementIds;

    expect(migrateProfile(saved).viewedAchievementIds).toEqual([]);
  });

  it("tracks lifetime coin earnings without confusing spending with progress", () => {
    const earned = recordEarnedCoins(structuredClone(defaultProfile), 125);
    const spent = { ...earned, coins: earned.coins - 25 };

    expect(spent.coins).toBe(100);
    expect(spent.totalCoinsEarned).toBe(125);
  });
});
