import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";

export interface InputViewportRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function pointerToWorldPoint(clientX: number, clientY: number, rect: InputViewportRect) {
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  return {
    x: clamp(((clientX - rect.left) / width) * WORLD_WIDTH, 0, WORLD_WIDTH),
    y: clamp(((clientY - rect.top) / height) * WORLD_HEIGHT, 0, WORLD_HEIGHT),
  };
}
