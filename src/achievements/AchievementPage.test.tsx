import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { defaultProfile } from "../persistence/profile";
import { achievements } from "./catalog";
import { AchievementPage } from "./AchievementPage";

describe("achievement page", () => {
  it("keeps the filters inside the opaque sticky dock", () => {
    const markup = renderToStaticMarkup(
      <AchievementPage profile={defaultProfile} language="zh-CN" onBack={() => undefined} />,
    );

    expect(markup).toContain('<div class="achievement-filter-dock"><nav class="achievement-filters"');
  });

  it("shows all achievements by default when none are unlocked", () => {
    const markup = renderToStaticMarkup(
      <AchievementPage profile={defaultProfile} language="zh-CN" onBack={() => undefined} />,
    );

    expect(markup).toContain('<button class="is-selected" aria-pressed="true">全部</button>');
    expect(markup).toContain(achievements[0].title["zh-CN"]);
    expect(markup).toContain(achievements.at(-1)?.title["zh-CN"]);
  });

  it("shows unlocked achievements by default when at least one is unlocked", () => {
    const unlockedProfile = {
      ...defaultProfile,
      unlockedAchievementIds: [achievements[0].id],
    };
    const markup = renderToStaticMarkup(
      <AchievementPage profile={unlockedProfile} language="zh-CN" onBack={() => undefined} />,
    );

    expect(markup).toContain('<button class="is-selected" aria-pressed="true">已解锁<small>1</small></button>');
    expect(markup).toContain(achievements[0].title["zh-CN"]);
    expect(markup).not.toContain(achievements[1].title["zh-CN"]);
  });
});
