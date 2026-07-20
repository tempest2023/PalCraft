import { describe, expect, it } from "vitest";
import { updraftPulseSpecs } from "./skillEffects";

describe("skill visual effects", () => {
  it("creates a lightweight updraft pulse without depending on Pal entities", () => {
    const pulses = updraftPulseSpecs();

    expect(pulses).toHaveLength(2);
    expect(pulses.every((pulse) => pulse.endScale > pulse.startScale)).toBe(true);
    expect(pulses.every((pulse) => pulse.duration >= 600 && pulse.initialOpacity > 0)).toBe(true);
  });
});
