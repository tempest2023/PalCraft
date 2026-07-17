import { describe, expect, it } from "vitest";
import { GameCommandSchema, GameEventJournal, GameEventSchema, formatGameEvent } from "./domain";

describe("game domain boundary", () => {
  it("rejects malformed UI commands before they reach physics", () => {
    expect(GameCommandSchema.safeParse({ type: "throw", velocityX: Number.NaN, velocityY: -20 }).success).toBe(false);
    expect(GameCommandSchema.parse({ type: "use-magnet" }).type).toBe("use-magnet");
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
});
