import { getRoute, getScene } from "../src/content/gameContent";
import { getLayoutVariant } from "../src/content/sceneCompiler";
import { FIXED_STEP_MS } from "../src/game/constants";
import { runPhysicsSoak } from "../src/simulation/physicsSoak";

function option(name: string) {
  const index = Bun.argv.indexOf(name);
  return index >= 0 ? Bun.argv[index + 1] : undefined;
}

const scene = getScene(option("--scene") ?? "fallen-realm");
if (!scene) throw new Error(`Unknown scene: ${option("--scene")}`);
const route = getRoute(option("--route") ?? scene.recommendedRouteId);
if (!route || !scene.approvedRouteIds.includes(route.id)) throw new Error(`Route is not approved for ${scene.id}`);
const layout = getLayoutVariant(scene, option("--layout") ?? scene.layoutVariants[scene.layoutVariants.length - 1].id);
const minutes = Number(option("--minutes") ?? 30);
const seed = Number(option("--seed") ?? 0xfe7b0a) >>> 0;
if (!Number.isFinite(minutes) || minutes <= 0) throw new Error("--minutes must be positive");
const ticks = Math.round(minutes * 60_000 / FIXED_STEP_MS);

const result = runPhysicsSoak(route, scene, layout, seed, { ticks });
const { fingerprint: _fingerprint, ...report } = result;
console.table([report]);
if (result.nonFiniteStates > 0 || result.escapedBodies > 0 || result.peakDynamicBodies > 60 || result.saveValidationFailures > 0) {
  throw new Error("Physics soak failed its stability budget");
}
console.log(`Physics soak passed · ${result.simulatedMinutes} simulated minutes · ${result.boundaryRecoveries} boundary recoveries`);
