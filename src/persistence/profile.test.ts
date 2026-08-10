import { describe, expect, it } from "vitest";
import { createDefaultProfile, defaultProfile, migrateProfile, recordEarnedCoins } from "./profile";

describe("profile migration", () => {
  it("starts a new player with no coins", () => {
    expect(defaultProfile.coins).toBe(0);
    expect(defaultProfile.settings.analyticsEnabled).toBe(false);
    expect(defaultProfile.settings.analyticsConsentAsked).toBe(false);
  });

  it("creates a new profile with the detected system language", () => {
    expect(createDefaultProfile("zh-CN").settings.language).toBe("zh-CN");
    expect(createDefaultProfile("ja-JP").settings.language).toBe("ja-JP");
    expect(createDefaultProfile("en-US").settings.language).toBe("en-US");
  });

  it("discards discoveries from an old profile schema", () => {
    const legacyProfile = {
      ...structuredClone(defaultProfile),
      schemaVersion: 3,
      discoveredPalIds: ["lifmunk", "gumoss", "gumoss"],
    };

    const migrated = migrateProfile(legacyProfile);

    expect(migrated.schemaVersion).toBe(6);
    expect(migrated.discoveredPalIds).toEqual([]);
  });

  it("resets malformed current profiles instead of preserving partial data", () => {
    const profile = structuredClone(defaultProfile);
    const { musicVolume: _musicVolume, ...legacySettings } = profile.settings;
    const savedProfile = { ...profile, settings: legacySettings };

    expect(migrateProfile(savedProfile).settings.musicVolume).toBe(1);
  });

  it("keeps analytics disabled when loading a profile saved before consent existed", () => {
    const profile = structuredClone(defaultProfile);
    const {
      analyticsEnabled: _analyticsEnabled,
      analyticsConsentAsked: _analyticsConsentAsked,
      ...previousSettings
    } = profile.settings;
    const savedProfile = { ...profile, settings: previousSettings };

    expect(migrateProfile(savedProfile).settings.analyticsEnabled).toBe(false);
    expect(migrateProfile(savedProfile).settings.analyticsConsentAsked).toBe(false);
  });

  it("preserves granted analytics consent across later game launches", () => {
    const savedProfile = structuredClone(defaultProfile);
    savedProfile.settings.analyticsEnabled = true;
    savedProfile.settings.analyticsConsentAsked = true;

    const reloadedProfile = migrateProfile(savedProfile);

    expect(reloadedProfile.settings.analyticsEnabled).toBe(true);
    expect(reloadedProfile.settings.analyticsConsentAsked).toBe(true);
  });

  it("uses a fresh language setting when the stored profile is incomplete", () => {
    const profile = structuredClone(defaultProfile);
    const { language: _language, ...legacySettings } = profile.settings;
    const savedProfile = { ...profile, settings: legacySettings };

    expect(migrateProfile(savedProfile).settings.language).toBe("zh-CN");
  });

  it("discards v4 economy and achievement progress", () => {
    const legacy = structuredClone(defaultProfile) as Record<string, unknown>;
    legacy.schemaVersion = 4;
    legacy.coins = 840;
    delete legacy.totalCoinsEarned;
    delete legacy.unlockedAchievementIds;
    delete legacy.viewedAchievementIds;

    const migrated = migrateProfile(legacy);

    expect(migrated.schemaVersion).toBe(6);
    expect(migrated.totalCoinsEarned).toBe(0);
    expect(migrated.unlockedAchievementIds).toEqual([]);
    expect(migrated.viewedAchievementIds).toEqual([]);
  });

  it("discards incomplete profiles instead of patching them", () => {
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
