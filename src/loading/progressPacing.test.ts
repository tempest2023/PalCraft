import { describe, expect, it } from "vitest";
import { MINIMUM_BOOT_LOADING_MS, pacedBootProgress } from "./progressPacing";

describe("paced boot progress", () => {
  it("moves linearly across the three-second minimum when resources are already ready", () => {
    expect(pacedBootProgress(100, 0)).toBe(0);
    expect(pacedBootProgress(100, MINIMUM_BOOT_LOADING_MS / 2)).toBe(50);
    expect(pacedBootProgress(100, MINIMUM_BOOT_LOADING_MS)).toBe(100);
  });

  it("never displays progress beyond the resources that have actually loaded", () => {
    expect(pacedBootProgress(18, 1500)).toBe(18);
    expect(pacedBootProgress(64, 4000)).toBe(64);
  });
});
