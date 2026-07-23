export type BackSwipeDirection = "left-to-right" | "right-to-left";

export interface GesturePoint {
  x: number;
  y: number;
  time: number;
}

const MAX_SWIPE_DURATION_MS = 700;
const MIN_HORIZONTAL_RATIO = 1.35;

export function detectEdgeBackSwipe(
  start: GesturePoint,
  end: GesturePoint,
  viewportWidth: number,
): BackSwipeDirection | null {
  if (viewportWidth <= 0 || end.time - start.time > MAX_SWIPE_DURATION_MS) return null;

  const edgeWidth = Math.min(48, viewportWidth * 0.12);
  const minimumDistance = Math.max(64, viewportWidth * 0.18);
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const horizontalDistance = Math.abs(deltaX);
  const verticalDistance = Math.abs(deltaY);

  if (
    horizontalDistance < minimumDistance
    || horizontalDistance < verticalDistance * MIN_HORIZONTAL_RATIO
  ) return null;
  if (start.x <= edgeWidth && deltaX > 0) return "left-to-right";
  if (start.x >= viewportWidth - edgeWidth && deltaX < 0) return "right-to-left";
  return null;
}

export function isHorizontalBackSwipeCandidate(
  start: GesturePoint,
  current: GesturePoint,
) {
  const horizontalDistance = Math.abs(current.x - start.x);
  const verticalDistance = Math.abs(current.y - start.y);
  return horizontalDistance >= 12 && horizontalDistance > verticalDistance * 1.1;
}
