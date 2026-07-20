import type { MergeRoute, SceneDefinition } from "../content/schemas";
import type { RunSave } from "./runSave";

interface RuntimeCatalog {
  contentVersion: string;
  routes: readonly MergeRoute[];
  scenes: readonly SceneDefinition[];
}

export function selectionFromRun(run: RunSave | null) {
  return run
    ? { sceneId: run.sceneId, routeId: run.routeId, seed: run.rngState }
    : null;
}

export function reconcileRunSave(run: RunSave | null, content: RuntimeCatalog): RunSave | null {
  if (!run) return null;
  const scene = content.scenes.find((candidate) => candidate.id === run.sceneId);
  const route = content.routes.find((candidate) => candidate.id === run.routeId);
  if (!scene || !route || !scene.approvedRouteIds.includes(route.id)) return null;

  const tiers = new Set(route.tiers.map((tier) => tier.tier));
  if (!tiers.has(run.nextTier) || !tiers.has(run.highestTier)) return null;
  if (run.orders.some((order) => !tiers.has(order.tier))) return null;
  if (run.entities.some((entity) => !tiers.has(entity.tier))) return null;

  const layoutVariantId = scene.layoutVariants.some((layout) => layout.id === run.layoutVariantId)
    ? run.layoutVariantId
    : scene.defaultLayoutVariantId;
  return {
    ...run,
    contentVersion: content.contentVersion,
    layoutVariantId,
  };
}
