import { describe, expect, it } from "vitest";
import { dragonRoute, routes } from "./gameContent";
import { palCatalog, palCatalogById } from "./palCatalog";
import { compileRouteAuthoring, generateRouteCandidates } from "./routeCompiler";
import { generatedRouteTemplates } from "./routeTemplates";

describe("route authoring compiler", () => {
  it("compiles fixed authoring without changing the approved dragon route", () => {
    expect(dragonRoute.tiers.map((tier) => tier.palId)).toEqual([
      "lamball",
      "cattiva",
      "pengullet",
      "chillette",
      "dinossom",
      "azurobe",
      "mammorest",
    ]);
    expect(dragonRoute.tiers.map((tier) => tier.renderDiameter)).toEqual([64, 76, 90, 108, 130, 156, 188]);
    expect(dragonRoute.tiers.map((tier) => tier.deliveryValue)).toEqual([8, 18, 38, 78, 160, 340, 888]);
    expect(dragonRoute.difficultyScore).toBe(0.85);
    expect(dragonRoute.rewardMultiplier).toBe(0.92);
  });

  it("generates deterministic candidates from the same template and seed", () => {
    const template = generatedRouteTemplates[0];
    const first = generateRouteCandidates(template, palCatalog, { count: 4, seed: 42 });
    const second = generateRouteCandidates(template, palCatalog, { count: 4, seed: 42 });
    expect(first).toEqual(second);
  });

  it("honors terminal, duplicate, tag and size constraints", () => {
    const template = generatedRouteTemplates[1];
    const candidates = generateRouteCandidates(template, palCatalog, { count: 8, seed: 99 });
    expect(candidates).toHaveLength(8);
    for (const candidate of candidates) {
      expect(candidate.palIds).toHaveLength(template.tierCount);
      expect(candidate.palIds[candidate.palIds.length - 1]).toBe(template.terminalPalId);
      expect(new Set(candidate.palIds).size).toBe(candidate.palIds.length);
      for (const requiredTag of template.constraints!.requiredTags) expect(candidate.coverage).toContain(requiredTag);
      for (let index = 1; index < candidate.palIds.length; index += 1) {
        const previous = palCatalogById.get(candidate.palIds[index - 1])!;
        const current = palCatalogById.get(candidate.palIds[index])!;
        expect(current.gameplay.sizeScore).toBeGreaterThanOrEqual(previous.gameplay.sizeScore - template.constraints!.maxSizeRegression);
      }
    }
  });

  it("compiles an approved generated candidate into the runtime route schema", () => {
    const template = generatedRouteTemplates[0];
    const [candidate] = generateRouteCandidates(template, palCatalog, { count: 1, seed: 7 });
    const runtime = compileRouteAuthoring(template, palCatalog, candidate.palIds);
    expect(runtime.id).toBe(template.id);
    expect(runtime.tiers.map((tier) => tier.tier)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(runtime.tiers[runtime.tiers.length - 1]?.palId).toBe("jetragon");
  });

  it("keeps every route visually and physically larger at each tier", () => {
    for (const route of routes) {
      for (let index = 1; index < route.tiers.length; index += 1) {
        expect(route.tiers[index].renderDiameter, `${route.id} T${index + 1} render size`).toBeGreaterThan(route.tiers[index - 1].renderDiameter);
        expect(route.tiers[index].collisionRadius, `${route.id} T${index + 1} collision size`).toBeGreaterThan(route.tiers[index - 1].collisionRadius);
      }
    }
  });
});
