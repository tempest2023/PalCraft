import { RouteAuthoringSchema, type PalAuthoring, type RouteAuthoring } from "./authoringSchemas";
import { balanceConfig } from "./balanceConfig";
import { RouteSchema, type MergeRoute } from "./schemas";

const routeCurves = balanceConfig.routeCurves;

export interface GeneratedRouteCandidate {
  rank: number;
  score: number;
  palIds: string[];
  coverage: string[];
  warnings: string[];
}

function curveValue(values: readonly number[], index: number, tierCount: number) {
  if (tierCount === values.length) return values[index];
  const progress = index / Math.max(1, tierCount - 1);
  const scaledIndex = progress * (values.length - 1);
  const lowerIndex = Math.floor(scaledIndex);
  const upperIndex = Math.min(values.length - 1, Math.ceil(scaledIndex));
  const blend = scaledIndex - lowerIndex;
  return values[lowerIndex] * (1 - blend) + values[upperIndex] * blend;
}

function spawnWeight(index: number, tierCount: number) {
  if (tierCount === routeCurves.spawnWeights.length) return routeCurves.spawnWeights[index];
  if (index === 0) return 62;
  if (index === 1) return 28;
  if (index === 2 && tierCount >= 5) return 10;
  return 0;
}

function catalogIndex(catalog: readonly PalAuthoring[]) {
  return new Map(catalog.map((entry) => [entry.id, entry]));
}

export function compileRouteAuthoring(
  input: RouteAuthoring,
  catalog: readonly PalAuthoring[],
  generatedPalIds?: readonly string[],
): MergeRoute {
  const authoring = RouteAuthoringSchema.parse(input);
  const ids = authoring.mode === "fixed" ? authoring.fixedPalIds : generatedPalIds;
  if (!ids || ids.length !== authoring.tierCount) {
    throw new Error(`Route ${authoring.id} requires exactly ${authoring.tierCount} pal IDs`);
  }
  if (ids[ids.length - 1] !== authoring.terminalPalId) {
    throw new Error(`Route ${authoring.id} must end with ${authoring.terminalPalId}`);
  }
  if (authoring.constraints?.duplicatePolicy !== "allow-variant" && new Set(ids).size !== ids.length) {
    throw new Error(`Route ${authoring.id} contains duplicate pal IDs`);
  }

  const byId = catalogIndex(catalog);
  const pals = ids.map((id) => {
    const entry = byId.get(id);
    if (!entry) throw new Error(`Route ${authoring.id} references missing pal ${id}`);
    return entry;
  });

  return RouteSchema.parse({
    id: authoring.id,
    displayName: authoring.displayName,
    description: authoring.description,
    sceneTags: authoring.sceneTags,
    difficulty: authoring.difficulty,
    difficultyScore: balanceConfig.routeDifficulty[authoring.difficulty].score,
    rewardMultiplier: balanceConfig.routeDifficulty[authoring.difficulty].rewardMultiplier,
    tiers: pals.map((pal, index) => {
      const tier = index + 1;
      const renderDiameter = Math.round(curveValue(routeCurves.renderDiameters, index, authoring.tierCount));
      return {
        tier,
        palId: pal.id,
        displayName: pal.displayName,
        epithet: authoring.epithetOverrides[pal.id] ?? pal.epithet,
        color: pal.color,
        accent: pal.accent,
        renderDiameter,
        collisionRadius: Math.round(renderDiameter * 0.43),
        density: (0.0018 + index * 0.00036) * authoring.densityScale,
        frictionAir: Math.max(0.018, 0.034 - index * 0.002),
        restitution: Math.max(0.16, 0.47 - index * 0.045 + authoring.bounceOffset),
        spawnWeight: spawnWeight(index, authoring.tierCount),
        deliveryValue: Math.round(curveValue(routeCurves.deliveryValues, index, authoring.tierCount)),
        rarity: pal.gameplay.rarity,
      };
    }),
  });
}

function stableJitter(seed: number, key: string) {
  let hash = seed >>> 0;
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

function tagCoverage(ids: readonly string[], byId: ReadonlyMap<string, PalAuthoring>) {
  const tags = new Set<string>();
  for (const id of ids) for (const tag of byId.get(id)?.tags ?? []) tags.add(tag);
  return tags;
}

export function generateRouteCandidates(
  input: RouteAuthoring,
  catalog: readonly PalAuthoring[],
  options: { count?: number; beamWidth?: number; seed?: number } = {},
): GeneratedRouteCandidate[] {
  const authoring = RouteAuthoringSchema.parse(input);
  if (authoring.mode !== "generated" || !authoring.constraints) {
    throw new Error("generateRouteCandidates requires a generated RouteAuthoring definition");
  }
  const count = Math.max(1, options.count ?? 5);
  const beamWidth = Math.max(count, options.beamWidth ?? 48);
  const seed = options.seed ?? 0x50414c;
  const weights = balanceConfig.routeGenerationWeights;
  const byId = catalogIndex(catalog);
  const terminal = byId.get(authoring.terminalPalId);
  if (!terminal) throw new Error(`Missing terminal pal ${authoring.terminalPalId}`);

  const themeTags = new Set([...authoring.sceneTags, ...authoring.constraints.requiredTags]);
  const pool = catalog.filter((pal) =>
    pal.id !== terminal.id
    && !authoring.constraints!.excludedPalIds.includes(pal.id)
    && pal.tags.some((tag) => themeTags.has(tag)));
  if (pool.length < authoring.tierCount - 1) throw new Error(`Route ${authoring.id} has too few eligible pals`);

  interface SearchState {
    ids: string[];
    score: number;
    lastSize: number;
    lastShape?: PalAuthoring["gameplay"]["shapeClass"];
  }

  let beam: SearchState[] = [{ ids: [], score: 0, lastSize: 0 }];
  for (let tierIndex = 0; tierIndex < authoring.tierCount - 1; tierIndex += 1) {
    const progress = tierIndex / Math.max(1, authoring.tierCount - 1);
    const targetSize = progress * terminal.gameplay.sizeScore;
    const targetRarity = 1 + progress * 4;
    const expanded: SearchState[] = [];

    for (const state of beam) {
      for (const candidate of pool) {
        if (authoring.constraints.duplicatePolicy === "forbid" && state.ids.includes(candidate.id)) continue;
        if (candidate.gameplay.sizeScore < state.lastSize - authoring.constraints.maxSizeRegression) continue;

        const themeOverlap = candidate.tags.filter((tag) => themeTags.has(tag)).length;
        const themeScore = Math.min(1, themeOverlap / 2);
        const sizeScore = 1 - Math.min(1, Math.abs(candidate.gameplay.sizeScore - targetSize));
        const rarityScore = 1 - Math.min(1, Math.abs(candidate.gameplay.rarity - targetRarity) / 4);
        const silhouetteScore = state.lastShape && state.lastShape !== candidate.gameplay.shapeClass ? 1 : 0.45;
        const jitter = stableJitter(seed, `${tierIndex}:${state.ids.join(",")}:${candidate.id}`) * 0.001;
        const stepScore = sizeScore * weights.sizeProgression
          + themeScore * weights.themeCoherence
          + silhouetteScore * weights.silhouetteVariety
          + rarityScore * weights.rarityCurve
          + jitter;
        expanded.push({
          ids: [...state.ids, candidate.id],
          score: state.score + stepScore,
          lastSize: candidate.gameplay.sizeScore,
          lastShape: candidate.gameplay.shapeClass,
        });
      }
    }

    expanded.sort((left, right) => right.score - left.score || left.ids.join(",").localeCompare(right.ids.join(",")));
    beam = expanded.slice(0, beamWidth);
    if (beam.length === 0) throw new Error(`Route ${authoring.id} search exhausted at tier ${tierIndex + 1}`);
  }

  const complete = beam
    .map((state) => ({ ...state, ids: [...state.ids, terminal.id] }))
    .filter((state) => {
      const coverage = tagCoverage(state.ids, byId);
      return authoring.constraints!.requiredTags.every((tag) => coverage.has(tag));
    })
    .slice(0, count);

  return complete.map((state, index) => {
    const coverage = [...tagCoverage(state.ids, byId)].sort();
    const warnings: string[] = [];
    if (!state.ids.some((id) => byId.get(id)?.gameplay.rarity === 5)) warnings.push("no-rarity-5-before-terminal");
    return {
      rank: index + 1,
      score: Number((state.score / Math.max(1, authoring.tierCount - 1)).toFixed(4)),
      palIds: state.ids,
      coverage,
      warnings,
    };
  });
}
