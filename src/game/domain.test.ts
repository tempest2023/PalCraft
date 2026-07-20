import { describe, expect, it } from "vitest";
import { GameCommandSchema, GameEventJournal, GameEventSchema, formatGameEvent } from "./domain";
import { feedbackCueForEvent } from "../platform/feedback";

describe("game domain boundary", () => {
  it("rejects malformed UI commands before they reach physics", () => {
    expect(GameCommandSchema.safeParse({ type: "throw", velocityX: Number.NaN, velocityY: -20 }).success).toBe(false);
    expect(GameCommandSchema.parse({ type: "use-magnet" }).type).toBe("use-magnet");
    expect(GameCommandSchema.parse({ type: "use-updraft" }).type).toBe("use-updraft");
    expect(GameCommandSchema.parse({ type: "deliver-order" }).type).toBe("deliver-order");
  });

  it("validates and bounds the event journal", () => {
    const journal = new GameEventJournal(2);
    journal.publish({ type: "ball.thrown", tick: 1, palId: "lamball", tier: 1 });
    journal.publish({ type: "pal.spawned", tick: 2, entityId: "pal-1", palId: "lamball", tier: 1 });
    const latest = journal.publish({ type: "skill.used", tick: 3, skill: "magnet" });
    expect(journal.snapshot().map((event) => event.tick)).toEqual([2, 3]);
    expect(formatGameEvent(latest)).toBe("skill:magnet");
    expect(GameEventSchema.safeParse({ type: "order.completed", tick: -1 }).success).toBe(false);
  });

  it("maps domain facts to platform feedback outside the rule branches", () => {
    expect(feedbackCueForEvent({ type: "pal.merged", tick: 2, fromTier: 2, toTier: 3, combo: 1, terminal: false })).toBe("merge");
    expect(feedbackCueForEvent({ type: "pal.merged", tick: 3, fromTier: 4, toTier: 5, combo: 1, terminal: false })).toBe("merge-good");
    expect(feedbackCueForEvent({ type: "pal.merged", tick: 4, fromTier: 5, toTier: 6, combo: 1, terminal: false })).toBe("merge-amazing");
    expect(feedbackCueForEvent({ type: "pal.merged", tick: 5, fromTier: 6, toTier: 7, combo: 2, terminal: true })).toBe("merge-unbelievable");
    expect(feedbackCueForEvent({ type: "run.completed", tick: 6, routeId: "dragon-ascent", elapsedTicks: 300 })).toBe("complete");
  });
});
