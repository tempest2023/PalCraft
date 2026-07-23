export const WORLD_WIDTH = 720;
export const WORLD_HEIGHT = 1120;
export const FIXED_STEP_MS = 1000 / 60;
export const MAX_STEPS_PER_FRAME = 5;
export const LAUNCHER = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT - 84 } as const;
export const AIM_GUIDE_LENGTH_RATIO = 0.85;
export const DELIVERY_ZONE = { x: WORLD_WIDTH / 2, y: 76, width: 220, height: 84 } as const;
export const DANGER_Y = 158;
