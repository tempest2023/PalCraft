import { routes, scenes } from "../src/content/gameContent";
import { simulateBalanceMatrix } from "../src/simulation/balanceSimulation";
import { balanceConfig } from "../src/content/balanceConfig";

function readNumberArgument(name: string, fallback: number) {
  const index = Bun.argv.indexOf(name);
  if (index < 0) return fallback;
  const parsed = Number(Bun.argv[index + 1]);
  if (!Number.isFinite(parsed) || parsed <= 0) throw new Error(`${name} must be a positive number`);
  return Math.floor(parsed);
}

const runs = readNumberArgument("--runs", 200);
const seed = readNumberArgument("--seed", 0x50414c);
const summaries = simulateBalanceMatrix(routes, scenes, runs, seed);

if (Bun.argv.includes("--json")) {
  console.log(JSON.stringify({ runsPerCombination: runs, baseSeed: seed, summaries }, null, 2));
} else {
  console.log(`PalCraft balance simulation · ${runs} runs per scene/layout/route · seed ${seed}`);
  console.table(summaries.map((summary) => ({
    scene: scenes.find((scene) => scene.id === summary.sceneId)?.displayName ?? summary.sceneId,
    layout: scenes.find((scene) => scene.id === summary.sceneId)?.layoutVariants.find((layout) => layout.id === summary.layoutId)?.displayName ?? summary.layoutId,
    route: routes.find((route) => route.id === summary.routeId)?.displayName ?? summary.routeId,
    completion: `${Math.round(summary.completionRate * 100)}%`,
    averageTime: `${Math.round(summary.averageSeconds)}s`,
    p90: `${Math.round(summary.p90Seconds)}s`,
    coins: Math.round(summary.averageCoins),
    orders: summary.averageOrders,
    overloadRuns: `${Math.round(summary.overloadRunRate * 100)}%`,
    peakEntities: summary.peakEntities,
  })));
}

const failed = summaries.filter((summary) => summary.completionRate < balanceConfig.contentGate.minimumCompletionRate);
if (failed.length > 0) {
  console.error(`Balance gate failed: ${failed.length} scene/layout/route combinations completed fewer than ${Math.round(balanceConfig.contentGate.minimumCompletionRate * 100)}% of runs.`);
  process.exitCode = 1;
}
