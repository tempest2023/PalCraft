import { Body, Vector } from "matter-js";
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";

export type BodyStabilityResult = "ok" | "speed-clamped" | "boundary-recovered" | "non-finite-reset";

export interface StabilityPoint {
  x: number;
  y: number;
}

export interface StabilityBounds {
  worldHeight?: number;
  maxDynamicSpeed?: number;
}

const MAX_DYNAMIC_SPEED = 52;
const ESCAPE_MARGIN = 4;
const RECOVERY_INSET = 30;

export function stabilizeDynamicBody(
  body: Body,
  radius: number,
  fallback: StabilityPoint,
  bounds: StabilityBounds = {},
): BodyStabilityResult {
  const worldHeight = bounds.worldHeight ?? WORLD_HEIGHT;
  const maxDynamicSpeed = bounds.maxDynamicSpeed ?? MAX_DYNAMIC_SPEED;
  const values = [body.position.x, body.position.y, body.velocity.x, body.velocity.y, body.angle, body.angularVelocity];
  if (!values.every(Number.isFinite)) {
    Body.setPosition(body, fallback);
    Body.setVelocity(body, { x: 0, y: 0 });
    Body.setAngle(body, 0);
    Body.setAngularVelocity(body, 0);
    return "non-finite-reset";
  }

  let velocity = body.velocity;
  let speedClamped = false;
  const speed = Vector.magnitude(velocity);
  if (speed > maxDynamicSpeed) {
    velocity = Vector.mult(Vector.normalise(velocity), maxDynamicSpeed);
    Body.setVelocity(body, velocity);
    speedClamped = true;
  }

  // Let Matter resolve ordinary contact penetration. Recovery only handles a
  // body that has tunneled completely beyond the world, then places it safely
  // inside the 28 px wall rather than fighting the solver every frame.
  const belowMinimumX = body.position.x < -radius - ESCAPE_MARGIN;
  const aboveMaximumX = body.position.x > WORLD_WIDTH + radius + ESCAPE_MARGIN;
  const belowMinimumY = body.position.y < -radius - ESCAPE_MARGIN;
  const aboveMaximumY = body.position.y > worldHeight + radius + ESCAPE_MARGIN;
  const outsideX = belowMinimumX || aboveMaximumX;
  const outsideY = belowMinimumY || aboveMaximumY;
  if (!outsideX && !outsideY) return speedClamped ? "speed-clamped" : "ok";

  Body.setPosition(body, {
    x: belowMinimumX
      ? RECOVERY_INSET + radius
      : aboveMaximumX
        ? WORLD_WIDTH - RECOVERY_INSET - radius
        : body.position.x,
    y: belowMinimumY
      ? RECOVERY_INSET + radius
      : aboveMaximumY
        ? worldHeight - RECOVERY_INSET - radius
        : body.position.y,
  });
  Body.setVelocity(body, {
    x: belowMinimumX
      ? Math.abs(velocity.x) * 0.32
      : aboveMaximumX
        ? -Math.abs(velocity.x) * 0.32
        : velocity.x,
    y: belowMinimumY
      ? Math.abs(velocity.y) * 0.32
      : aboveMaximumY
        ? -Math.abs(velocity.y) * 0.32
        : velocity.y,
  });
  return "boundary-recovered";
}
