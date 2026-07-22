import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AchievementMenuBadge } from "./AchievementIcon";

describe("achievement menu badge", () => {
  it("is hidden when there are no unlocked achievements", () => {
    expect(renderToStaticMarkup(<AchievementMenuBadge count={0} />)).toBe("");
  });

  it("shows positive unlocked achievement counts", () => {
    expect(renderToStaticMarkup(<AchievementMenuBadge count={3} />)).toContain(">3</em>");
  });
});
