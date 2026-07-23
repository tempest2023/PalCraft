import { Bodies, Body } from "matter-js";
import { describe, expect, it } from "vitest";
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import { stabilizeDynamicBody } from "./physicsStability";

describe("dynamic body stability", () => {
  it("recovers a body that tunnels past a wall", () => {
    const body = Bodies.circle(WORLD_WIDTH + 200, -90, 40);
    Body.setVelocity(body, { x: 80, y: -70 });
    expect(stabilizeDynamicBody(body, 40, { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT - 120 })).toBe("boundary-recovered");
    expect(body.position.x).toBeLessThan(WORLD_WIDTH);
    expect(body.position.y).toBeGreaterThan(0);
    expect(body.velocity.x).toBeLessThan(0);
    expect(body.velocity.y).toBeGreaterThan(0);
  });

  it("clamps extreme speed before it can destabilize collision resolution", () => {
    const body = Bodies.circle(300, 600, 30);
    Body.setVelocity(body, { x: 200, y: 0 });
    expect(stabilizeDynamicBody(body, 30, { x: 300, y: 600 })).toBe("speed-clamped");
    expect(body.speed).toBeLessThanOrEqual(52.01);
  });

  it("uses responsive world bounds and speed limits for a tall arena", () => {
    const body = Bodies.circle(300, 1500, 30);
    Body.setVelocity(body, { x: 80, y: 0 });
    expect(stabilizeDynamicBody(
      body,
      30,
      { x: 300, y: 1200 },
      { worldHeight: 1400, maxDynamicSpeed: 65 },
    )).toBe("boundary-recovered");
    expect(body.position.y).toBeLessThan(1400);
    expect(Math.hypot(body.velocity.x, body.velocity.y)).toBeLessThanOrEqual(65.01);
  });
});
