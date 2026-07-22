import { describe, expect, it } from "vitest";
import { defaultProfile } from "../persistence/profile";
import {
  achievementAssetPath,
  achievementMetricValue,
  achievements,
  reconcileAchievements,
  unreadAchievementCount,
  withAchievementsViewed,
  withAchievementUnlocked,
  withAllAchievementsUnlocked,
} from "./catalog";

describe("achievement catalog", () => {
  it("contains every requested merge, coin and order milestone", () => {
    const targets = (metric: string) => achievements.filter((entry) => entry.metric === metric).map((entry) => entry.target);
    expect(targets("merges")).toEqual([10, 100, 1_000, 10_000]);
    expect(targets("coins")).toEqual([100, 1_000, 10_000, 100_000, 1_000_000]);
    expect(targets("orders")).toEqual([1, 10, 100, 1_000, 10_000]);
  });

  it("maps every achievement to its generated image asset", () => {
    expect(achievements.map((entry) => achievementAssetPath(entry.id))).toEqual(
      achievements.map((entry) => `/assets/achievements/${entry.id}.png`),
    );
  });

  it("increases the number of visible symbols for larger goals in each series", () => {
    for (const metric of ["merges", "coins", "orders", "pals", "routes", "tier", "upgrades"] as const) {
      const series = achievements.filter((entry) => entry.metric === metric);
      expect(series.map((entry) => entry.symbolCount)).toEqual([...series].map((entry) => entry.symbolCount).sort((a, b) => a - b));
    }
  });

  it("unlocks every reached achievement once and preserves progress metrics", () => {
    const profile = {
      ...structuredClone(defaultProfile),
      totalMerges: 100,
      totalCoinsEarned: 1_000,
      ordersCompleted: 10,
    };
    const first = reconcileAchievements(profile);
    expect(first.newlyUnlocked.map((entry) => entry.id)).toEqual([
      "merge-10", "merge-100", "coins-100", "coins-1000", "orders-1", "orders-10",
    ]);
    const second = reconcileAchievements(first.profile);
    expect(second.newlyUnlocked).toEqual([]);
    expect(achievementMetricValue("coins", second.profile)).toBe(1_000);
  });

  it("supports deterministic dev-tool activation and deactivation", () => {
    const activated = withAchievementUnlocked(defaultProfile, "merge-10", true);
    expect(activated.unlockedAchievementIds).toEqual(["merge-10"]);
    expect(withAchievementUnlocked(activated, "merge-10", false).unlockedAchievementIds).toEqual([]);
    expect(withAchievementUnlocked(defaultProfile, "unknown", true)).toBe(defaultProfile);

    const all = withAllAchievementsUnlocked(defaultProfile, true);
    expect(all.unlockedAchievementIds).toEqual(achievements.map((definition) => definition.id));
    expect(withAllAchievementsUnlocked(all, false).unlockedAchievementIds).toEqual([]);
  });

  it("counts only unlocked achievements that have not been viewed", () => {
    const firstUnlock = withAchievementUnlocked(defaultProfile, "merge-10", true);
    expect(unreadAchievementCount(firstUnlock)).toBe(1);

    const viewed = withAchievementsViewed(firstUnlock);
    expect(viewed.viewedAchievementIds).toEqual(["merge-10"]);
    expect(unreadAchievementCount(viewed)).toBe(0);
    expect(withAchievementsViewed(viewed)).toBe(viewed);

    const secondUnlock = withAchievementUnlocked(viewed, "merge-100", true);
    expect(unreadAchievementCount(secondUnlock)).toBe(1);

    const reset = withAchievementUnlocked(secondUnlock, "merge-10", false);
    expect(reset.viewedAchievementIds).not.toContain("merge-10");
  });
});
