import {
  AIM_GUIDE_LENGTH_RATIO,
  DANGER_Y,
  LAUNCHER,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from "./constants";

export interface ResponsiveArenaMetrics {
  scale: number;
  worldHeight: number;
  canvasWidth: number;
  canvasHeight: number;
}

const BASE_LAUNCHER_BOTTOM_INSET = WORLD_HEIGHT - LAUNCHER.y;
const MIN_LAUNCHER_CLEARANCE = 50;
const MAX_LAUNCH_POWER_SCALE = 1.5;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function responsiveArenaMetrics(hostWidth: number, hostHeight: number): ResponsiveArenaMetrics {
  const width = Math.max(1, hostWidth);
  const height = Math.max(1, hostHeight);
  const scale = Math.min(width / WORLD_WIDTH, height / WORLD_HEIGHT);
  const worldHeight = Math.max(WORLD_HEIGHT, height / scale);
  return {
    scale,
    worldHeight,
    canvasWidth: WORLD_WIDTH * scale,
    canvasHeight: worldHeight * scale,
  };
}

export function launcherWorldY(
  metrics: ResponsiveArenaMetrics,
  launcherCenterY?: number,
) {
  const fallbackY = metrics.worldHeight - BASE_LAUNCHER_BOTTOM_INSET;
  const measuredY = launcherCenterY === undefined
    ? fallbackY
    : launcherCenterY / metrics.scale;
  return clamp(measuredY, DANGER_Y + 240, metrics.worldHeight - MIN_LAUNCHER_CLEARANCE);
}

export function launcherWorldX(
  metrics: ResponsiveArenaMetrics,
  hostWidth: number,
  launcherCenterX?: number,
  fallbackX = LAUNCHER.x,
) {
  if (launcherCenterX === undefined) return clamp(fallbackX, MIN_LAUNCHER_CLEARANCE, WORLD_WIDTH - MIN_LAUNCHER_CLEARANCE);
  const canvasLeft = (Math.max(1, hostWidth) - metrics.canvasWidth) / 2;
  const measuredX = (launcherCenterX - canvasLeft) / metrics.scale;
  return clamp(measuredX, MIN_LAUNCHER_CLEARANCE, WORLD_WIDTH - MIN_LAUNCHER_CLEARANCE);
}

export function launchPowerScaleForLauncher(launcherY: number) {
  const baseTravel = LAUNCHER.y - DANGER_Y;
  const currentTravel = Math.max(baseTravel, launcherY - DANGER_Y);
  return clamp(currentTravel / baseTravel, 1, MAX_LAUNCH_POWER_SCALE);
}

export function aimGuideLengthForArena(worldHeight: number) {
  return Math.max(0, worldHeight) * AIM_GUIDE_LENGTH_RATIO;
}

export function launcherVisualDiameterForDock(dockDiameter: number) {
  return Math.max(36, dockDiameter - 20);
}
