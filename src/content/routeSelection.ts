import type { MergeRoute, SceneDefinition } from "./schemas";
import { xorshift32 } from "../game/rules";

export interface RouteSelectionProgress {
  bestTier: number;
  routesCompleted: readonly string[];
  recentRouteIds: readonly string[];
}

export function nextSelectionSeed(seed: number) {
  const random = xorshift32(seed);
  random.next();
  return random.getState();
}

export function selectRuntimeRoute(
  scene: SceneDefinition,
  routeCatalog: readonly MergeRoute[],
  progress: RouteSelectionProgress,
  seed: number,
) {
  const compatible = scene.approvedRouteIds
    .map((routeId) => routeCatalog.find((route) => route.id === routeId))
    .filter((route): route is MergeRoute => Boolean(route));
  if (compatible.length === 0) throw new Error(`Scene ${scene.id} has no compatible runtime routes`);

  const lastRouteId = progress.recentRouteIds[0];
  const candidates = compatible.length > 1
    ? compatible.filter((route) => route.id !== lastRouteId)
    : compatible;
  const weighted = candidates.map((route) => {
    const recentIndex = progress.recentRouteIds.indexOf(route.id);
    const recencyPenalty = recentIndex < 0 ? 1 : Math.max(0.35, 0.6 + recentIndex * 0.12);
    const completionBias = progress.routesCompleted.includes(route.id) ? 0.86 : 1.18;
    const difficultyFit = route.difficulty === "hard" && progress.bestTier < 4 ? 0.72 : 1;
    return { route, weight: recencyPenalty * completionBias * difficultyFit };
  });
  const totalWeight = weighted.reduce((sum, entry) => sum + entry.weight, 0);
  let cursor = xorshift32(seed).next() * totalWeight;
  for (const entry of weighted) {
    cursor -= entry.weight;
    if (cursor <= 0) return entry.route;
  }
  return weighted[weighted.length - 1].route;
}

export function recordRecentRoute<T extends RouteSelectionProgress>(progress: T, routeId: string): T {
  return {
    ...progress,
    recentRouteIds: [routeId, ...progress.recentRouteIds.filter((candidate) => candidate !== routeId)].slice(0, 4),
  };
}
