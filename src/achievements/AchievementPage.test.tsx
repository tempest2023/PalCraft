import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { defaultProfile } from "../persistence/profile";
import { AchievementPage } from "./AchievementPage";

describe("achievement page", () => {
  it("keeps the filters inside the opaque sticky dock", () => {
    const markup = renderToStaticMarkup(
      <AchievementPage profile={defaultProfile} language="zh-CN" onBack={() => undefined} />,
    );

    expect(markup).toContain('<div class="achievement-filter-dock"><nav class="achievement-filters"');
  });
});
