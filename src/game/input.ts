import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";

export interface InputViewportRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function pointerToWorldPoint(
  clientX: number,
  clientY: number,
  rect: InputViewportRect,
  worldHeight = WORLD_HEIGHT,
) {
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  return {
    x: clamp(((clientX - rect.left) / width) * WORLD_WIDTH, 0, WORLD_WIDTH),
    y: clamp(((clientY - rect.top) / height) * worldHeight, 0, worldHeight),
  };
}

export function pointAtFixedDistance(
  origin: Readonly<{ x: number; y: number }>,
  target: Readonly<{ x: number; y: number }>,
  distance: number,
) {
  const deltaX = target.x - origin.x;
  const deltaY = target.y - origin.y;
  const magnitude = Math.hypot(deltaX, deltaY);
  if (magnitude === 0) return { x: origin.x, y: origin.y };
  const scale = distance / magnitude;
  return {
    x: origin.x + deltaX * scale,
    y: origin.y + deltaY * scale,
  };
}
