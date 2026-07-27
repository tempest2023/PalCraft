import { mainlineScenes, routes } from "../src/content/gameContent";
import { calculateMainlineIncome } from "../src/content/economy";

const result = calculateMainlineIncome(mainlineScenes, routes, 9);

console.table(result.calculations.map((calculation) => ({
  map: calculation.campaignOrder,
  scene: mainlineScenes.find((scene) => scene.id === calculation.sceneId)?.displayName ?? calculation.sceneId,
  conservative: calculation.conservativeIncome,
  expected: `${Math.round(calculation.expectedLow)}–${Math.round(calculation.expectedHigh)}`,
  ceiling: calculation.planningCeiling,
})));

console.table([{
  throughMap: 9,
  conservativeGross: result.conservativeGross,
  expected: `${Math.round(result.expectedLow)}–${Math.round(result.expectedHigh)}`,
  planningCeiling: result.planningCeiling,
  rerollBudget: result.rerollBudget,
  conservativeSpendable: result.conservativeSpendable,
  totalUpgradeCost: result.totalUpgradeCost,
  surplus: result.conservativeSpendable - result.totalUpgradeCost,
}]);

if (result.conservativeSpendable < result.totalUpgradeCost) {
  throw new Error("Nine-map conservative income no longer covers every upgrade");
}
