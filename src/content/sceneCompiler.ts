import { SceneAuthoringSchema, type SceneAuthoring } from "./authoringSchemas";
import { SceneSchema, type LayoutVariant, type MergeRoute, type SceneDefinition, type SensorZone, type ZoneGeometry } from "./schemas";

const WORLD_WIDTH = 720;
const WORLD_HEIGHT = 1120;

function geometryWithinWorld(geometry: ZoneGeometry) {
  if (geometry.shape === "circle") {
    return geometry.x - geometry.radius >= 0 && geometry.x + geometry.radius <= WORLD_WIDTH
      && geometry.y - geometry.radius >= 0 && geometry.y + geometry.radius <= WORLD_HEIGHT;
  }
  const cosine = Math.abs(Math.cos(geometry.angle));
  const sine = Math.abs(Math.sin(geometry.angle));
  const halfWidth = cosine * geometry.width / 2 + sine * geometry.height / 2;
  const halfHeight = sine * geometry.width / 2 + cosine * geometry.height / 2;
  return geometry.x - halfWidth >= 0 && geometry.x + halfWidth <= WORLD_WIDTH
    && geometry.y - halfHeight >= 0 && geometry.y + halfHeight <= WORLD_HEIGHT;
}

export function compileSceneAuthoring(input: SceneAuthoring, routeCatalog: readonly MergeRoute[]): SceneDefinition {
  const authoring = SceneAuthoringSchema.parse(input);
  const routesById = new Map(routeCatalog.map((route) => [route.id, route]));
  const excluded = new Set(authoring.routePolicy.excludedRouteIds);
  const approvedRoutes = authoring.routePolicy.mode === "explicit"
    ? authoring.routePolicy.routeIds.map((routeId) => {
      const route = routesById.get(routeId);
      if (!route) throw new Error(`Scene ${authoring.id} references missing route ${routeId}`);
      return route;
    })
    : routeCatalog.filter((route) =>
      authoring.routePolicy.requiredRouteTags.every((tag) => route.sceneTags.includes(tag)),
    );
  const approvedRouteIds = approvedRoutes
    .filter((route) => !excluded.has(route.id))
    .map((route) => route.id);

  if (approvedRouteIds.length === 0) throw new Error(`Scene ${authoring.id} has no approved routes`);
  if (!approvedRouteIds.includes(authoring.routePolicy.recommendedRouteId)) {
    throw new Error(`Scene ${authoring.id} recommended route is outside its approved pool`);
  }
  for (const layout of authoring.layoutVariants) {
    if (layout.launcher.x < 28 || layout.launcher.x > WORLD_WIDTH - 28 || layout.launcher.y < 28 || layout.launcher.y > WORLD_HEIGHT - 28) {
      throw new Error(`Scene ${authoring.id} layout ${layout.id} launcher is outside the playable world`);
    }
    for (const body of layout.staticBodies) {
      if (!geometryWithinWorld(body.geometry)) throw new Error(`Scene ${authoring.id} layout ${layout.id} body ${body.id} exceeds world bounds`);
    }
    for (const zone of layout.sensorZones) {
      if (!geometryWithinWorld(zone.geometry)) throw new Error(`Scene ${authoring.id} layout ${layout.id} zone ${zone.id} exceeds world bounds`);
    }
  }

  return SceneSchema.parse({
    id: authoring.id,
    displayName: authoring.displayName,
    subtitle: authoring.subtitle,
    description: authoring.description,
    biomeTags: authoring.biomeTags,
    unlock: authoring.unlock,
    approvedRouteIds,
    recommendedRouteId: authoring.routePolicy.recommendedRouteId,
    campaign: authoring.campaign,
    palette: authoring.palette,
    visualLayers: authoring.visualLayers,
    layoutVariants: authoring.layoutVariants,
    defaultLayoutVariantId: authoring.defaultLayoutVariantId,
    modifier: authoring.modifier,
  });
}

export function getLayoutVariant(scene: SceneDefinition, layoutId?: string): LayoutVariant {
  return scene.layoutVariants.find((layout) => layout.id === layoutId)
    ?? scene.layoutVariants.find((layout) => layout.id === scene.defaultLayoutVariantId)
    ?? scene.layoutVariants[0];
}

export function selectLayoutVariant(scene: SceneDefinition, seed: number): LayoutVariant {
  const totalWeight = scene.layoutVariants.reduce((sum, layout) => sum + layout.weight, 0);
  let cursor = ((seed >>> 0) / 0x1_0000_0000) * totalWeight;
  for (const layout of scene.layoutVariants) {
    cursor -= layout.weight;
    if (cursor <= 0) return layout;
  }
  return getLayoutVariant(scene);
}

export function getSensorZone(layout: LayoutVariant, kind: SensorZone["kind"]): SensorZone {
  const zone = layout.sensorZones.find((candidate) => candidate.kind === kind);
  if (!zone) throw new Error(`Layout ${layout.id} has no ${kind} zone`);
  return zone;
}

export function zoneContainsPoint(zone: SensorZone, x: number, y: number) {
  const geometry = zone.geometry;
  if (geometry.shape === "circle") {
    return (x - geometry.x) ** 2 + (y - geometry.y) ** 2 <= geometry.radius ** 2;
  }
  const cosine = Math.cos(-geometry.angle);
  const sine = Math.sin(-geometry.angle);
  const offsetX = x - geometry.x;
  const offsetY = y - geometry.y;
  const localX = offsetX * cosine - offsetY * sine;
  const localY = offsetX * sine + offsetY * cosine;
  return Math.abs(localX) <= geometry.width / 2 && Math.abs(localY) <= geometry.height / 2;
}
