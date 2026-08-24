import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LoadingScreen } from "./LoadingScreen";

describe("loading screen", () => {
  it("announces real progress without showing game tips during app startup", () => {
    const markup = renderToStaticMarkup(
      <LoadingScreen progress={42} stage="images" language="zh-CN" />,
    );

    expect(markup).toContain('role="progressbar"');
    expect(markup).toContain('aria-valuenow="42"');
    expect(markup).toContain('class="loading-game-title"');
    expect(markup).toContain('aria-label="合成空涡龙"');
    expect(markup).toContain("is-pink-accent");
    expect(markup).not.toContain("<br");
    expect(markup).not.toContain("冒险 TIP");
    expect(markup).toContain("<strong>42%</strong>");
    expect(markup).not.toContain("<i>!</i>");
  });

  it("can show tips when reused for an in-game loading flow", () => {
    const markup = renderToStaticMarkup(
      <LoadingScreen progress={42} stage="images" language="zh-CN" showTips />,
    );

    expect(markup).toContain("冒险 TIP");
  });

  it("offers a retry action after a resource failure", () => {
    const markup = renderToStaticMarkup(
      <LoadingScreen progress={86} stage="audio" language="en-US" error onRetry={() => undefined} />,
    );

    expect(markup).toContain('aria-label="MERGE TO JETRAGON"');
    expect(markup).toMatch(/<main class="loading-screen[^"]*" data-language="en-US"/);
    expect(markup).toContain('class="loading-title-word loading-title-to"');
    expect(markup).toContain('class="loading-title-word loading-title-name"');
    expect(markup).toContain("A few supplies did not make it");
    expect(markup).toContain(">Pack again</button>");
  });

  it("waits for an explicit user gesture after reaching 100 percent", () => {
    const markup = renderToStaticMarkup(
      <LoadingScreen
        progress={100}
        stage="finishing"
        language="zh-CN"
        readyToEnter
        onEnter={() => undefined}
      />,
    );

    expect(markup).not.toContain(">远征准备完成<");
    expect(markup).toContain("点击任意位置进入游戏");
    expect(markup).toContain('class="loading-enter-surface"');
    expect(markup).toContain('aria-label="点击任意位置进入游戏"');
    expect(markup).toContain('role="button"');
    expect(markup).not.toContain("Enter");
    expect(markup).not.toContain("空格键");
    expect(markup).not.toContain("autoFocus");
    expect(markup).not.toContain("<i>↑</i>");
    expect(markup).not.toContain("冒险 TIP");
  });
});
