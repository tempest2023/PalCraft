import { describe, expect, it } from "vitest";
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import { pointerToWorldPoint } from "./input";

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
});
