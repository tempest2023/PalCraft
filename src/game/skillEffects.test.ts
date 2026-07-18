import { describe, expect, it } from "vitest";
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import { shakePulseSpecs } from "./skillEffects";

describe("skill visual effects", () => {
  it("creates a board-wide shake pulse without depending on Pal entities", () => {
    const pulses = shakePulseSpecs();
    const halfBoardDiagonal = Math.hypot(WORLD_WIDTH / 2, WORLD_HEIGHT / 2);

    expect(pulses).toHaveLength(3);
    expect(pulses.some((pulse) => pulse.outerRadius * pulse.endScale > halfBoardDiagonal)).toBe(true);
    expect(pulses.every((pulse) => pulse.duration >= 600 && pulse.initialOpacity > 0)).toBe(true);
  });
});
