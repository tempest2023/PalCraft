import { describe, expect, it } from "vitest";
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import { pointAtFixedDistance, pointerToWorldPoint } from "./input";

describe("pointer input mapping", () => {
  const rect = { left: 100, top: 50, width: 360, height: 560 };

  it("maps an offset canvas into logical world coordinates", () => {
    expect(pointerToWorldPoint(280, 330, rect)).toEqual({ x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 });
    expect(pointerToWorldPoint(100, 50, rect)).toEqual({ x: 0, y: 0 });
    expect(pointerToWorldPoint(460, 610, rect)).toEqual({ x: WORLD_WIDTH, y: WORLD_HEIGHT });
  });

  it("clamps a captured pointer dragged beyond the canvas", () => {
    expect(pointerToWorldPoint(-500, -500, rect)).toEqual({ x: 0, y: 0 });
    expect(pointerToWorldPoint(2000, 2000, rect)).toEqual({ x: WORLD_WIDTH, y: WORLD_HEIGHT });
  });

  it("stays finite while a canvas is temporarily collapsed", () => {
    const point = pointerToWorldPoint(100, 50, { left: 100, top: 50, width: 0, height: 0 });
    expect(Number.isFinite(point.x)).toBe(true);
    expect(Number.isFinite(point.y)).toBe(true);
  });

  it("maps pointer height into an extended responsive world", () => {
    const point = pointerToWorldPoint(280, 470, rect, 1400);
    expect(point).toEqual({ x: WORLD_WIDTH / 2, y: 1050 });
  });
});

describe("aim guide geometry", () => {
  it("keeps the guide length fixed while preserving the target direction", () => {
    const origin = { x: 360, y: 1036 };
    const nearTarget = { x: 420, y: 916 };
    const farTarget = { x: 600, y: 556 };
    const nearEnd = pointAtFixedDistance(origin, nearTarget, 260);
    const farEnd = pointAtFixedDistance(origin, farTarget, 260);

    expect(Math.hypot(nearEnd.x - origin.x, nearEnd.y - origin.y)).toBeCloseTo(260);
    expect(Math.hypot(farEnd.x - origin.x, farEnd.y - origin.y)).toBeCloseTo(260);
    expect((nearEnd.x - origin.x) / (nearEnd.y - origin.y)).toBeCloseTo(
      (nearTarget.x - origin.x) / (nearTarget.y - origin.y),
    );
    expect((farEnd.x - origin.x) / (farEnd.y - origin.y)).toBeCloseTo(
      (farTarget.x - origin.x) / (farTarget.y - origin.y),
    );
  });

  it("stays at the origin when no direction is available", () => {
    expect(pointAtFixedDistance({ x: 12, y: 34 }, { x: 12, y: 34 }, 260)).toEqual({ x: 12, y: 34 });
  });
});
