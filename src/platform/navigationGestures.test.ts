import { describe, expect, it } from "vitest";
import { detectEdgeBackSwipe, isHorizontalBackSwipeCandidate } from "./navigationGestures";

describe("mobile back swipe recognition", () => {
  it("accepts swipes from either screen edge toward the center", () => {
    expect(detectEdgeBackSwipe(
      { x: 8, y: 420, time: 0 },
      { x: 128, y: 430, time: 240 },
      390,
    )).toBe("left-to-right");
    expect(detectEdgeBackSwipe(
      { x: 382, y: 420, time: 0 },
      { x: 252, y: 410, time: 260 },
      390,
    )).toBe("right-to-left");
  });

  it("rejects center swipes, short swipes, vertical scrolling, and slow drags", () => {
    expect(detectEdgeBackSwipe(
      { x: 120, y: 420, time: 0 },
      { x: 260, y: 425, time: 200 },
      390,
    )).toBeNull();
    expect(detectEdgeBackSwipe(
      { x: 8, y: 420, time: 0 },
      { x: 42, y: 422, time: 200 },
      390,
    )).toBeNull();
    expect(detectEdgeBackSwipe(
      { x: 8, y: 300, time: 0 },
      { x: 90, y: 440, time: 250 },
      390,
    )).toBeNull();
    expect(detectEdgeBackSwipe(
      { x: 8, y: 420, time: 0 },
      { x: 128, y: 425, time: 900 },
      390,
    )).toBeNull();
  });

  it("locks horizontal movement only after the gesture has a clear direction", () => {
    const start = { x: 8, y: 420, time: 0 };
    expect(isHorizontalBackSwipeCandidate(start, { x: 16, y: 423, time: 20 })).toBe(false);
    expect(isHorizontalBackSwipeCandidate(start, { x: 36, y: 424, time: 60 })).toBe(true);
    expect(isHorizontalBackSwipeCandidate(start, { x: 16, y: 450, time: 60 })).toBe(false);
  });
});
