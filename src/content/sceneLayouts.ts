import { LayoutVariantSchema, type LayoutVariant, type ZoneGeometry } from "./schemas";

const rectangle = (x: number, y: number, width: number, height: number, angle = 0): ZoneGeometry => ({
  shape: "rectangle", x, y, width, height, angle,
});
const circle = (x: number, y: number, radius: number): ZoneGeometry => ({ shape: "circle", x, y, radius });

function layout(
  id: string,
  displayName: string,
  modifierZoneId: string,
  modifierGeometry: ZoneGeometry,
  launcherX = 360,
  weight = 0.56,
) {
  return LayoutVariantSchema.parse({
    id,
    displayName,
    weight,
    launcher: { x: launcherX, y: 1036 },
    // Internal shelves and rocks could trap large merged Pals. Layout
    // variants now differ only by launcher/modifier placement; the arena
    // boundary is still built separately by GameSession.
    staticBodies: [],
    sensorZones: [
      // The delivery sensor begins at the top wall and ends exactly on the
      // dashed danger boundary (y=158), so touching any part of the yellow
      // region is a valid delivery with no dead strip between visuals.
      { id: `${id}-delivery`, kind: "delivery", geometry: rectangle(360, 86, 692, 144) },
      { id: `${id}-danger`, kind: "danger", geometry: rectangle(360, 96, 652, 124) },
      { id: modifierZoneId, kind: "modifier", geometry: modifierGeometry },
    ],
  });
}

export const sceneLayouts: Record<string, LayoutVariant[]> = {
  "bamboo-valley": [
    layout("bamboo-open", "翠竹溪谷", "bamboo-breeze", rectangle(360, 560, 520, 210)),
    layout("bamboo-grove", "竹影回廊", "bamboo-breeze", rectangle(360, 560, 500, 220), 346, 0.44),
  ],
  "sunshine-realm": [
    layout("sunshine-open", "天阳圣境", "solar-blessing", circle(360, 500, 136)),
    layout("sunshine-gates", "日轮门廊", "solar-blessing", circle(360, 510, 148), 374, 0.44),
  ],
  "verdant-basin": [
    layout("meadow-open", "开阔草甸", "meadow-main", rectangle(360, 570, 520, 260)),
    layout("meadow-stones", "溪石草甸", "meadow-main", rectangle(360, 570, 500, 250), 332, 0.44),
  ],
  "azure-current": [
    layout("tidal-open", "潮汐航道", "tidal-stream", rectangle(360, 560, 520, 176)),
    layout("tidal-islets", "浮礁水道", "tidal-stream", rectangle(360, 550, 520, 188), 388, 0.44),
  ],
  "sunscorched-ruins": [
    layout("dune-open", "赤沙盆地", "deep-sand", rectangle(360, 570, 520, 260)),
    layout("ruin-gates", "遗迹门廊", "deep-sand", rectangle(360, 582, 500, 248), 344, 0.44),
  ],
  "frostbound-slope": [
    layout("ice-open", "镜面冰湖", "mirror-ice", rectangle(360, 570, 520, 260)),
    layout("ice-ridges", "冰脊峡谷", "mirror-ice", rectangle(360, 570, 500, 250), 376, 0.44),
  ],
  "ember-crater": [
    layout("crater-open", "主熔岩口", "thermal-vent", circle(360, 620, 116)),
    layout("crater-spines", "黑岩裂谷", "thermal-vent", circle(360, 610, 126), 340, 0.44),
  ],
  "fallen-realm": [
    layout("pulse-open", "晶簇断层", "ancient-pulse", circle(360, 620, 132)),
    layout("pulse-prisms", "棱晶回廊", "ancient-pulse", circle(360, 610, 142), 382, 0.44),
  ],
  "sunlit-island": [
    layout("sun-open", "日照花庭", "sun-blessing", circle(360, 500, 128)),
    layout("sun-groves", "花木岛径", "sun-blessing", circle(360, 510, 138), 350, 0.44),
  ],
  "world-tree-crown": [
    layout("canopy-open", "树冠圣域", "canopy-blessing", circle(360, 500, 132)),
    layout("canopy-roots", "古根回廊", "canopy-blessing", circle(360, 512, 144), 370, 0.44),
  ],
};
