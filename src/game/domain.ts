import { z } from "zod";

export const GameCommandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("throw"), velocityX: z.number().finite(), velocityY: z.number().finite() }),
  z.object({ type: z.literal("use-magnet") }),
  z.object({ type: z.literal("use-updraft") }),
  z.object({ type: z.literal("deliver-order") }),
  z.object({ type: z.literal("reroll-next") }),
]);

const EventBaseSchema = z.object({ tick: z.number().int().nonnegative() });

export const GameEventSchema = z.discriminatedUnion("type", [
  EventBaseSchema.extend({ type: z.literal("session.started"), layoutId: z.string(), routeId: z.string() }),
  EventBaseSchema.extend({ type: z.literal("ball.thrown"), palId: z.string(), tier: z.number().int().positive() }),
  EventBaseSchema.extend({ type: z.literal("pal.spawned"), entityId: z.string(), palId: z.string(), tier: z.number().int().positive() }),
  EventBaseSchema.extend({ type: z.literal("pal.merged"), fromTier: z.number().int().positive(), toTier: z.number().int().positive(), combo: z.number().int().positive(), terminal: z.boolean() }),
  EventBaseSchema.extend({ type: z.literal("order.completed"), orderId: z.string(), tier: z.number().int().positive(), reward: z.number().int().nonnegative() }),
  EventBaseSchema.extend({ type: z.literal("skill.used"), skill: z.enum(["magnet", "updraft"]) }),
  EventBaseSchema.extend({ type: z.literal("next.rerolled"), palId: z.string(), tier: z.number().int().positive(), cost: z.number().int().nonnegative() }),
  EventBaseSchema.extend({ type: z.literal("board.overloaded"), removedEntityIds: z.array(z.string()) }),
  EventBaseSchema.extend({ type: z.literal("run.completed"), routeId: z.string(), elapsedTicks: z.number().int().nonnegative() }),
]);

export type GameCommand = z.infer<typeof GameCommandSchema>;
export type GameEvent = z.infer<typeof GameEventSchema>;

export function formatGameEvent(event: GameEvent) {
  switch (event.type) {
    case "session.started": return `session:started:${event.layoutId}`;
    case "ball.thrown": return `ball:throw:t${event.tier}`;
    case "pal.spawned": return `pal:spawn:${event.palId}`;
    case "pal.merged": return `pal:merge:t${event.toTier}`;
    case "order.completed": return `order:complete:t${event.tier}`;
    case "skill.used": return `skill:${event.skill}`;
    case "next.rerolled": return `next:rerolled:t${event.tier}`;
    case "board.overloaded": return "board:overload";
    case "run.completed": return `route:complete:${event.routeId}`;
  }
}

export class GameEventJournal {
  private readonly records: GameEvent[] = [];

  constructor(private readonly capacity = 64) {}

  publish(input: GameEvent) {
    const event = GameEventSchema.parse(input);
    this.records.push(event);
    if (this.records.length > this.capacity) this.records.splice(0, this.records.length - this.capacity);
    return event;
  }

  latest() {
    return this.records[this.records.length - 1];
  }

  snapshot() {
    return [...this.records];
  }

  clear() {
    this.records.length = 0;
  }

  get size() {
    return this.records.length;
  }
}
