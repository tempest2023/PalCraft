import { gameContent } from "../src/content/gameContent";
import { AssetManifestSchema, TextureAtlasManifestSchema } from "../src/content/assetSchemas";
import { palCatalog } from "../src/content/palCatalog";
import { compileRouteAuthoring, generateRouteCandidates } from "../src/content/routeCompiler";
import { generatedRouteTemplates } from "../src/content/routeTemplates";
import { canonicalJson } from "../src/content/canonicalJson";
import { ContentReportSchema } from "../src/content/contentReport";
import { RuntimeContentSchema } from "../src/content/runtimeContent";
import { inspectGlb, inspectGltfJson, modelBudgetErrors } from "../src/content/modelInspector";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { imageSize } from "image-size";
import { balanceConfig } from "../src/content/balanceConfig";
import { simulateBalanceMatrix } from "../src/simulation/balanceSimulation";

const errors: string[] = [];
const routeIds = new Set<string>();
const sceneIds = new Set<string>();
const palIds = new Set<string>();
const maximumRouteTier = Math.max(...gameContent.routes.map((route) => route.tiers.length));
let textureSourceRecords: Array<{ speciesId: string; contentHash: string; url: string }> = [];

const runtimeContentFile = Bun.file(resolve("public/content/runtime-content.json"));
if (!await runtimeContentFile.exists()) {
  errors.push("Runtime content artifact is missing");
} else {
  const parsedRuntimeContent = RuntimeContentSchema.safeParse(await runtimeContentFile.json());
  if (!parsedRuntimeContent.success) {
    errors.push(`Runtime content artifact is invalid: ${parsedRuntimeContent.error.message}`);
  } else {
    const { contentHash, ...payload } = parsedRuntimeContent.data;
    const actualHash = createHash("sha256").update(canonicalJson(payload)).digest("hex");
    if (actualHash !== contentHash) errors.push("Runtime content artifact hash does not match its payload");
    if (payload.contentVersion !== gameContent.version) errors.push("Runtime content version does not match game content");
    if (payload.routes.length !== gameContent.routes.length || payload.scenes.length !== gameContent.scenes.length) {
      errors.push("Runtime content artifact is missing routes or scenes");
    }
  }
}

for (const pal of palCatalog) {
  if (palIds.has(pal.id)) errors.push(`Duplicate pal authoring id: ${pal.id}`);
  palIds.add(pal.id);
}

for (const route of gameContent.routes) {
  if (routeIds.has(route.id)) errors.push(`Duplicate route id: ${route.id}`);
  routeIds.add(route.id);
  const expectedTiers = Array.from({ length: route.tiers.length }, (_, index) => index + 1);
  if (route.tiers.some((tier, index) => tier.tier !== expectedTiers[index])) {
    errors.push(`Route ${route.id} has non-contiguous tiers`);
  }
  if (!route.tiers.some((tier) => tier.spawnWeight > 0)) {
    errors.push(`Route ${route.id} has no spawnable tier`);
  }
  for (const tier of route.tiers) {
    if (tier.collisionRadius >= tier.renderDiameter / 2) {
      errors.push(`Route ${route.id} tier ${tier.tier} collision radius is too large`);
    }
  }
}

for (const template of generatedRouteTemplates) {
  try {
    const [candidate] = generateRouteCandidates(template, palCatalog, { count: 1, seed: 0x50414c });
    if (!candidate) errors.push(`Generated route template ${template.id} produced no candidate`);
    else compileRouteAuthoring(template, palCatalog, candidate.palIds);
  } catch (error) {
    errors.push(`Generated route template ${template.id} failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

const assetManifestPath = resolve("public/assets/pals/asset-manifest.json");
const assetManifestFile = Bun.file(assetManifestPath);
if (await assetManifestFile.exists()) {
  const parsedManifest = AssetManifestSchema.safeParse(await assetManifestFile.json());
  if (!parsedManifest.success) {
    errors.push(`Asset manifest is invalid: ${parsedManifest.error.message}`);
  } else {
    const manifest = parsedManifest.data;
    textureSourceRecords = manifest.entries
      .filter((entry): entry is typeof entry & { texture: NonNullable<typeof entry.texture> } => Boolean(entry.texture))
      .map((entry) => ({ speciesId: entry.speciesId, contentHash: entry.contentHash, url: entry.texture.url }))
      .sort((left, right) => left.speciesId.localeCompare(right.speciesId));
    const sourceIds = new Set(manifest.sources.map((source) => source.id));
    const assetEntries = new Map<string, (typeof manifest.entries)[number]>();
    for (const entry of manifest.entries) {
      if (assetEntries.has(entry.speciesId)) errors.push(`Duplicate asset entry: ${entry.speciesId}`);
      assetEntries.set(entry.speciesId, entry);
      if (!sourceIds.has(entry.sourceRef)) errors.push(`Asset ${entry.speciesId} references missing source ${entry.sourceRef}`);
      const urls = [entry.texture?.url, entry.model?.url].filter((url): url is string => Boolean(url));
      const hash = createHash("sha256");
      for (const url of urls.sort()) {
        const path = resolve("public", url.replace(/^\//, ""));
        const file = Bun.file(path);
        if (!await file.exists()) {
          errors.push(`Asset ${entry.speciesId} file is missing: ${url}`);
          continue;
        }
        hash.update(new Uint8Array(await file.arrayBuffer()));
      }
      if (urls.length > 0 && hash.digest("hex") !== entry.contentHash) {
        errors.push(`Asset ${entry.speciesId} content hash does not match its files`);
      }
      if (entry.texture && (entry.texture.width > 2048 || entry.texture.height > 2048)) {
        errors.push(`Asset ${entry.speciesId} texture exceeds the 2048px source budget`);
      }
      if (entry.model) {
        const modelPath = resolve("public", entry.model.url.replace(/^\//, ""));
        const modelFile = Bun.file(modelPath);
        if (await modelFile.exists()) {
          try {
            const inspection = entry.model.url.toLowerCase().endsWith(".glb")
              ? inspectGlb(new Uint8Array(await modelFile.arrayBuffer()))
              : inspectGltfJson(await modelFile.text(), modelFile.size);
            for (const budgetError of modelBudgetErrors(inspection)) errors.push(`Asset ${entry.speciesId} model budget: ${budgetError}`);
            for (const metric of ["byteLength", "triangleCount", "nodeCount", "meshCount", "materialCount", "textureCount", "boneCount"] as const) {
              if (entry.model[metric] !== inspection[metric]) errors.push(`Asset ${entry.speciesId} model ${metric} does not match Manifest`);
            }
          } catch (error) {
            errors.push(`Asset ${entry.speciesId} model inspection failed: ${error instanceof Error ? error.message : String(error)}`);
          }
        }
      }
    }
    for (const route of gameContent.routes) {
      for (const tier of route.tiers) {
        if (!assetEntries.has(tier.palId)) errors.push(`Route ${route.id} references pal without an asset: ${tier.palId}`);
      }
    }
  }
} else errors.push("Asset manifest is missing");

const contentReportFile = Bun.file(resolve("public/content/content-report.json"));
if (!await contentReportFile.exists()) {
  errors.push("Content report is missing");
} else {
  const parsedReport = ContentReportSchema.safeParse(await contentReportFile.json());
  if (!parsedReport.success) errors.push(`Content report is invalid: ${parsedReport.error.message}`);
  else {
    if (parsedReport.data.contentVersion !== gameContent.version) errors.push("Content report version does not match game content");
    if (parsedReport.data.routes.length !== gameContent.routes.length) errors.push("Content report is missing routes");
    if (parsedReport.data.scenes.length !== gameContent.scenes.length) errors.push("Content report is missing scenes");
    for (const route of parsedReport.data.routes) {
      if (route.assetCoverage.available !== route.assetCoverage.required) errors.push(`Content report route ${route.id} has incomplete asset coverage`);
    }
  }
}

const textureAtlasPath = resolve("public/assets/pals/texture-atlas.json");
const textureAtlasFile = Bun.file(textureAtlasPath);
if (!await textureAtlasFile.exists()) {
  errors.push("Runtime texture atlas manifest is missing");
} else {
  const parsedAtlas = TextureAtlasManifestSchema.safeParse(await textureAtlasFile.json());
  if (!parsedAtlas.success) {
    errors.push(`Runtime texture atlas manifest is invalid: ${parsedAtlas.error.message}`);
  } else {
    const atlas = parsedAtlas.data;
    const expectedSourceHash = createHash("sha256").update(canonicalJson(textureSourceRecords)).digest("hex");
    if (atlas.sourceHash !== expectedSourceHash) errors.push("Runtime texture atlas is stale relative to Asset Manifest");
    const atlasSpecies = new Set(atlas.entries.map((entry) => entry.speciesId));
    for (const source of textureSourceRecords) {
      if (!atlasSpecies.has(source.speciesId)) errors.push(`Runtime texture atlas is missing ${source.speciesId}`);
    }
    for (const entry of atlas.entries) {
      if (!textureSourceRecords.some((source) => source.speciesId === entry.speciesId)) {
        errors.push(`Runtime texture atlas contains unknown species ${entry.speciesId}`);
      }
    }
    for (const variant of atlas.variants) {
      if (variant.width !== atlas.columns * variant.cellSize || variant.height !== atlas.rows * variant.cellSize) {
        errors.push(`Runtime texture atlas variant ${variant.id} dimensions do not match its grid`);
      }
      const variantPath = resolve("public", variant.url.replace(/^\//, ""));
      const variantFile = Bun.file(variantPath);
      if (!await variantFile.exists()) {
        errors.push(`Runtime texture atlas variant is missing: ${variant.url}`);
        continue;
      }
      const bytes = new Uint8Array(await variantFile.arrayBuffer());
      if (createHash("sha256").update(bytes).digest("hex") !== variant.contentHash) {
        errors.push(`Runtime texture atlas variant hash does not match: ${variant.id}`);
      }
      const dimensions = imageSize(bytes);
      if (dimensions.width !== variant.width || dimensions.height !== variant.height) {
        errors.push(`Runtime texture atlas variant dimensions do not match: ${variant.id}`);
      }
    }
  }
}

for (const scene of gameContent.scenes) {
  if (sceneIds.has(scene.id)) errors.push(`Duplicate scene id: ${scene.id}`);
  sceneIds.add(scene.id);
  if (!scene.approvedRouteIds.includes(scene.recommendedRouteId)) {
    errors.push(`Scene ${scene.id} recommends a route outside its approved pool`);
  }
  if (scene.campaign.available && scene.unlock.minCompletedRoutes > gameContent.routes.length) {
    errors.push(`Scene ${scene.id} requires more completed routes than the catalog contains`);
  }
  if (scene.unlock.minBestTier > maximumRouteTier) {
    errors.push(`Scene ${scene.id} requires a tier that no route can reach`);
  }
  for (const routeId of scene.approvedRouteIds) {
    if (!routeIds.has(routeId)) errors.push(`Scene ${scene.id} references missing route ${routeId}`);
  }
  if (["flow-zone", "impulse-zone"].includes(scene.modifier.type) && !scene.modifier.direction) {
    errors.push(`Scene ${scene.id} modifier needs a direction`);
  }
  if (scene.modifier.type === "impulse-zone" && !scene.modifier.intervalTicks) {
    errors.push(`Scene ${scene.id} impulse modifier needs intervalTicks`);
  }
  if (scene.layoutVariants.length < 2) errors.push(`Scene ${scene.id} needs at least two layout variants`);
  for (const layout of scene.layoutVariants) {
    const modifierZones = layout.sensorZones.filter((zone) => zone.kind === "modifier" && zone.id === scene.modifier.zoneId);
    if (modifierZones.length !== 1) errors.push(`Scene ${scene.id} layout ${layout.id} does not resolve modifier zone ${scene.modifier.zoneId}`);
  }
}

const balanceGate = balanceConfig.contentGate;
const balanceSummaries = simulateBalanceMatrix(
  gameContent.routes,
  gameContent.scenes.filter((scene) => scene.campaign.available),
  balanceGate.runsPerCombination,
  0x50414c,
);
for (const summary of balanceSummaries) {
  const label = `${summary.sceneId}/${summary.layoutId}/${summary.routeId}`;
  if (summary.completionRate < balanceGate.minimumCompletionRate) errors.push(`Balance ${label} completion rate is too low`);
  if (summary.averageSeconds > balanceGate.maximumAverageSeconds) errors.push(`Balance ${label} average completion time is too high`);
  if (summary.averageCoins < balanceGate.minimumAverageCoins || summary.averageCoins > balanceGate.maximumAverageCoins) {
    errors.push(`Balance ${label} average coins are outside the configured range`);
  }
  if (summary.overloadRunRate > balanceGate.maximumOverloadRunRate) errors.push(`Balance ${label} overload rate is too high`);
  if (summary.peakEntities > balanceGate.maximumPeakEntities) errors.push(`Balance ${label} peak entities exceed the configured range`);
}

if (!gameContent.scenes.some((scene) => scene.campaign.available && scene.unlock.minCompletedRoutes === 0 && scene.unlock.minBestTier === 1)) {
  errors.push("At least one scene must be available to a new profile");
}

const reachableSceneIds = new Set<string>();
const reachableRouteIds = new Set<string>();
let reachableBestTier = 1;
let progressionChanged = true;
while (progressionChanged) {
  progressionChanged = false;
  for (const scene of gameContent.scenes) {
    if (!scene.campaign.available) continue;
    if (reachableSceneIds.has(scene.id)) continue;
    if (scene.unlock.minCompletedRoutes > reachableRouteIds.size || scene.unlock.minBestTier > reachableBestTier) continue;
    reachableSceneIds.add(scene.id);
    progressionChanged = true;
    for (const routeId of scene.approvedRouteIds) {
      reachableRouteIds.add(routeId);
      const route = gameContent.routes.find((candidate) => candidate.id === routeId);
      if (route) reachableBestTier = Math.max(reachableBestTier, route.tiers.length);
    }
  }
}
for (const scene of gameContent.scenes) {
  if (scene.campaign.available && !reachableSceneIds.has(scene.id)) errors.push(`Scene ${scene.id} is unreachable from a new profile`);
}

const mainlineScenes = gameContent.scenes.filter((scene) => scene.campaign.kind === "mainline");
if (mainlineScenes.length !== 10) errors.push("Campaign must contain exactly ten mainline scenes");
for (const scene of mainlineScenes) {
  if (scene.approvedRouteIds.length !== 1) errors.push(`Mainline scene ${scene.id} must own exactly one route`);
}
if (mainlineScenes[8]?.recommendedRouteId) {
  const route = gameContent.routes.find((candidate) => candidate.id === mainlineScenes[8].recommendedRouteId);
  if (route?.tiers[route.tiers.length - 1]?.palId !== "jetragon") errors.push("The ninth mainline route must end with Jetragon");
}
if (mainlineScenes[9]?.recommendedRouteId) {
  const route = gameContent.routes.find((candidate) => candidate.id === mainlineScenes[9].recommendedRouteId);
  if (route?.tiers[route.tiers.length - 1]?.palId !== "astralym") errors.push("The tenth mainline route must end with Astralym");
}

if (errors.length) {
  for (const error of errors) console.error(`CONTENT ERROR: ${error}`);
  process.exit(1);
}

console.log(`Content ${gameContent.version} validated`);
console.log(`Routes: ${gameContent.routes.length} · Scenes: ${gameContent.scenes.length} · Layouts: ${gameContent.scenes.reduce((sum, scene) => sum + scene.layoutVariants.length, 0)}`);
console.log(`Pal authoring records: ${palCatalog.length} · Generated templates: ${generatedRouteTemplates.length}`);
console.log(`Balance gate: ${balanceSummaries.length} combinations × ${balanceGate.runsPerCombination} deterministic runs`);
for (const scene of gameContent.scenes) {
  console.log(`- ${scene.displayName}: ${scene.modifier.type} · ${scene.layoutVariants.length} layouts · ${scene.approvedRouteIds.length} routes`);
}
