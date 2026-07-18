import { LayoutVariantSchema, type LayoutVariant, type StaticBody, type ZoneGeometry } from "./schemas";

type BodyInput = Omit<StaticBody, "friction" | "restitution"> & Partial<Pick<StaticBody, "friction" | "restitution">>;

const rectangle = (x: number, y: number, width: number, height: number, angle = 0): ZoneGeometry => ({
  shape: "rectangle", x, y, width, height, angle,
});
const circle = (x: number, y: number, radius: number): ZoneGeometry => ({ shape: "circle", x, y, radius });

function layout(
  id: string,
  displayName: string,
  modifierZoneId: string,
  modifierGeometry: ZoneGeometry,
  staticBodies: BodyInput[] = [],
  launcherX = 360,
) {
  return LayoutVariantSchema.parse({
    id,
    displayName,
    weight: staticBodies.length > 0 ? 0.44 : 0.56,
    launcher: { x: launcherX, y: 1036 },
    staticBodies,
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

const rock = (id: string, x: number, y: number, radius: number, colorRole: StaticBody["colorRole"] = "boundary"): BodyInput => ({
  id,
  geometry: circle(x, y, radius),
  colorRole,
  friction: 0.18,
  restitution: 0.52,
});

const shelf = (id: string, x: number, y: number, width: number, angle: number, colorRole: StaticBody["colorRole"] = "boundary"): BodyInput => ({
  id,
  geometry: rectangle(x, y, width, 18, angle),
  colorRole,
  friction: 0.12,
  restitution: 0.58,
});

export const sceneLayouts: Record<string, LayoutVariant[]> = {
  "bamboo-valley": [
    layout("bamboo-open", "翠竹溪谷", "bamboo-breeze", rectangle(360, 560, 520, 210)),
    layout("bamboo-grove", "竹影回廊", "bamboo-breeze", rectangle(360, 560, 500, 220), [shelf("west-bamboo", 205, 710, 132, -0.32, "accent"), shelf("east-bamboo", 515, 690, 132, 0.32, "accent")], 346),
  ],
  "sunshine-realm": [
    layout("sunshine-open", "天阳圣境", "solar-blessing", circle(360, 500, 136)),
    layout("sunshine-gates", "日轮门廊", "solar-blessing", circle(360, 510, 148), [shelf("west-sun-gate", 198, 700, 142, -0.4, "accent"), shelf("east-sun-gate", 522, 700, 142, 0.4, "accent")], 374),
  ],
  "verdant-basin": [
    layout("meadow-open", "开阔草甸", "meadow-main", rectangle(360, 570, 520, 260)),
    layout("meadow-stones", "溪石草甸", "meadow-main", rectangle(360, 570, 500, 250), [rock("west-moss-stone", 188, 742, 28), rock("east-moss-stone", 524, 668, 34)], 332),
  ],
  "azure-current": [
    layout("tidal-open", "潮汐航道", "tidal-stream", rectangle(360, 560, 520, 176)),
    layout("tidal-islets", "浮礁水道", "tidal-stream", rectangle(360, 550, 520, 188), [rock("west-islet", 174, 702, 34), rock("east-islet", 548, 760, 30)], 388),
  ],
  "sunscorched-ruins": [
    layout("dune-open", "赤沙盆地", "deep-sand", rectangle(360, 570, 520, 260)),
    layout("ruin-gates", "遗迹门廊", "deep-sand", rectangle(360, 582, 500, 248), [shelf("west-ruin", 208, 716, 132, -0.22), shelf("east-ruin", 508, 650, 142, 0.2)], 344),
  ],
  "frostbound-slope": [
    layout("ice-open", "镜面冰湖", "mirror-ice", rectangle(360, 570, 520, 260)),
    layout("ice-ridges", "冰脊峡谷", "mirror-ice", rectangle(360, 570, 500, 250), [shelf("west-ice-ridge", 198, 688, 126, 0.3, "accent"), shelf("east-ice-ridge", 522, 752, 126, -0.3, "accent")], 376),
  ],
  "ember-crater": [
    layout("crater-open", "主熔岩口", "thermal-vent", circle(360, 620, 116)),
    layout("crater-spines", "黑岩裂谷", "thermal-vent", circle(360, 610, 126), [rock("west-basalt", 198, 756, 34), rock("east-basalt", 522, 700, 38)], 340),
  ],
  "fallen-realm": [
    layout("pulse-open", "晶簇断层", "ancient-pulse", circle(360, 620, 132)),
    layout("pulse-prisms", "棱晶回廊", "ancient-pulse", circle(360, 610, 142), [shelf("west-prism", 206, 720, 118, -0.48, "accent"), shelf("east-prism", 514, 720, 118, 0.48, "accent")], 382),
  ],
  "sunlit-island": [
    layout("sun-open", "日照花庭", "sun-blessing", circle(360, 500, 128)),
    layout("sun-groves", "花木岛径", "sun-blessing", circle(360, 510, 138), [rock("west-grove", 178, 720, 30, "accent"), rock("east-grove", 542, 652, 32, "accent")], 350),
  ],
  "world-tree-crown": [
    layout("canopy-open", "树冠圣域", "canopy-blessing", circle(360, 500, 132)),
    layout("canopy-roots", "古根回廊", "canopy-blessing", circle(360, 512, 144), [shelf("west-root", 196, 714, 146, -0.38), shelf("east-root", 524, 666, 154, 0.34)], 370),
  ],
};
