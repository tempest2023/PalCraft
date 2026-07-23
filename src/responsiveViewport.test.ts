import { describe, expect, it } from "vitest";
import { isIOSDevice } from "./responsiveViewport";

describe("responsive viewport platform detection", () => {
  it("detects current iPhone and iPad user agents", () => {
    expect(isIOSDevice({
      maxTouchPoints: 5,
      platform: "iPhone",
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X)",
    })).toBe(true);

    expect(isIOSDevice({
      maxTouchPoints: 5,
      platform: "MacIntel",
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)",
    })).toBe(true);
  });

  it("does not apply iOS spacing to Android or desktop browsers", () => {
    expect(isIOSDevice({
      maxTouchPoints: 5,
      platform: "Linux armv8l",
      userAgent: "Mozilla/5.0 (Linux; Android 16)",
    })).toBe(false);

    expect(isIOSDevice({
      maxTouchPoints: 0,
      platform: "MacIntel",
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)",
    })).toBe(false);
  });
});
