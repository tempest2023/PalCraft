import {
  Bodies,
  Body,
  Composite,
  Engine,
  Events,
  type IEventCollision,
} from "matter-js";
import { getSensorZone, zoneContainsPoint } from "../content/sceneCompiler";
import { gameContent } from "../content/gameContent";
import type { LayoutVariant, MergeRoute, PalTier, SceneDefinition, ZoneGeometry } from "../content/schemas";
import { FIXED_STEP_MS, WORLD_HEIGHT, WORLD_WIDTH } from "../game/constants";
import { stabilizeDynamicBody } from "../game/physicsStability";
import { chooseSpawnTier, getNextTier, launcherSafetyForce, orderReward, palPhysicsMass, xorshift32 } from "../game/rules";
import { RunSaveSchema } from "../persistence/runSave";

interface SoakEntity {
  id: number;
  tier: PalTier;
  body: Body;
}

export interface PhysicsSoakResult {
  sceneId: string;
  layoutId: string;
  routeId: string;
  seed: number;
  ticks: number;
  simulatedMinutes: number;
  spawned: number;
  merges: number;
  overloadRecoveries: number;
  peakDynamicBodies: number;
  finalDynamicBodies: number;
  highestTier: number;
  nonFiniteStates: number;
  escapedBodies: number;
  boundaryRecoveries: number;
  saveCheckpoints: number;
  saveValidationFailures: number;
  fingerprint: string;
}

export interface PhysicsSoakOptions {
  ticks: number;
  spawnEveryTicks: number;
  maximumDynamicBodies: number;
}

const defaultOptions: PhysicsSoakOptions = {
  ticks: 36_000,
  spawnEveryTicks: 300,
  maximumDynamicBodies: 20,
};

function matterBody(geometry: ZoneGeometry, options: Parameters<typeof Bodies.rectangle>[4]) {
  return geometry.shape === "circle"
    ? Bodies.circle(geometry.x, geometry.y, geometry.radius, options)
    : Bodies.rectangle(geometry.x, geometry.y, geometry.width, geometry.height, { ...options, angle: geometry.angle });
}

function finiteBody(body: Body) {
  return [body.position.x, body.position.y, body.velocity.x, body.velocity.y, body.angle, body.angularVelocity]
    .every(Number.isFinite);
}

function fingerprint(entities: Iterable<SoakEntity>) {
  return [...entities]
    .sort((left, right) => left.id - right.id)
    .map((entity) => [
      entity.tier.tier,
      Math.round(entity.body.position.x * 10),
      Math.round(entity.body.position.y * 10),
      Math.round(entity.body.velocity.x * 100),
      Math.round(entity.body.velocity.y * 100),
    ].join(":"))
    .join("|");
}

export function runPhysicsSoak(
  route: MergeRoute,
  scene: SceneDefinition,
  layout: LayoutVariant,
  seed: number,
  options: Partial<PhysicsSoakOptions> = {},
): PhysicsSoakResult {
  const config = { ...defaultOptions, ...options };
  const engine = Engine.create({ enableSleeping: true });
  engine.gravity.scale = 0;
  const random = xorshift32(seed);
  const modifierZone = getSensorZone(layout, "modifier");
  const entities = new Map<number, SoakEntity>();
  const bodyIds = new Map<number, number>();
  let nextId = 1;
  let spawned = 0;
  let merges = 0;
  let overloadRecoveries = 0;
  let peakDynamicBodies = 0;
  let highestTier = 1;
  let nonFiniteStates = 0;
  let escapedBodies = 0;
  let boundaryRecoveries = 0;
  let saveCheckpoints = 0;
  let saveValidationFailures = 0;
  let candidates: Array<[number, number]> = [];

  const staticOptions = { isStatic: true, restitution: 0.45, friction: 0.12 };
  Composite.add(engine.world, [
    Bodies.rectangle(14, WORLD_HEIGHT / 2, 28, WORLD_HEIGHT, staticOptions),
    Bodies.rectangle(WORLD_WIDTH - 14, WORLD_HEIGHT / 2, 28, WORLD_HEIGHT, staticOptions),
    Bodies.rectangle(WORLD_WIDTH / 2, 14, WORLD_WIDTH, 28, staticOptions),
    Bodies.rectangle(WORLD_WIDTH / 2, WORLD_HEIGHT - 14, WORLD_WIDTH, 28, staticOptions),
    ...layout.staticBodies.map((definition) => matterBody(definition.geometry, {
      isStatic: true,
      restitution: definition.restitution,
      friction: definition.friction,
    })),
    ...layout.sensorZones.map((zone) => matterBody(zone.geometry, { isStatic: true, isSensor: true })),
  ]);

  const addEntity = (tier: PalTier, x: number, y: number, velocityX: number, velocityY: number) => {
    const body = Bodies.circle(x, y, tier.collisionRadius, {
      density: tier.density,
      frictionAir: tier.frictionAir,
      restitution: tier.restitution,
      label: `soak-pal:${nextId}`,
    });
    Body.setMass(body, palPhysicsMass(tier.tier));
    Body.setVelocity(body, { x: velocityX, y: velocityY });
    const entity = { id: nextId, tier, body };
    nextId += 1;
    entities.set(entity.id, entity);
    bodyIds.set(body.id, entity.id);
    Composite.add(engine.world, body);
    highestTier = Math.max(highestTier, tier.tier);
    return entity;
  };

  const removeEntity = (entity: SoakEntity) => {
    entities.delete(entity.id);
    bodyIds.delete(entity.body.id);
    Composite.remove(engine.world, entity.body);
  };

  const onCollision = (event: IEventCollision<Engine>) => {
    for (const pair of event.pairs) {
      const left = bodyIds.get(pair.bodyA.id);
      const right = bodyIds.get(pair.bodyB.id);
      if (left && right && left !== right) candidates.push(left < right ? [left, right] : [right, left]);
    }
  };
  Events.on(engine, "collisionStart", onCollision);
  Events.on(engine, "collisionActive", onCollision);

  for (let tick = 0; tick < config.ticks; tick += 1) {
    if (tick % config.spawnEveryTicks === 0) {
      const tier = chooseSpawnTier(route.tiers, random.next());
      addEntity(
        tier,
        layout.launcher.x + (random.next() - 0.5) * 28,
        layout.launcher.y,
        (random.next() - 0.5) * 15,
        -18 - random.next() * 14,
      );
      spawned += 1;
    }

    for (const entity of entities.values()) {
      const safetyForce = launcherSafetyForce(
        entity.body.position.x,
        entity.body.position.y,
        entity.tier.collisionRadius,
        entity.body.mass,
        layout.launcher.x,
        layout.launcher.y,
        entity.id,
      );
      if (safetyForce) Body.applyForce(entity.body, entity.body.position, safetyForce);
      if (!zoneContainsPoint(modifierZone, entity.body.position.x, entity.body.position.y)) continue;
      switch (scene.modifier.type) {
        case "surface-friction":
          entity.body.frictionAir = Math.max(0.001, Math.min(0.16, entity.tier.frictionAir * scene.modifier.strength));
          break;
        case "flow-zone": {
          const direction = scene.modifier.direction ?? [1, 0];
          Body.applyForce(entity.body, entity.body.position, {
            x: direction[0] * 0.000012 * scene.modifier.strength * entity.body.mass,
            y: direction[1] * 0.000012 * scene.modifier.strength * entity.body.mass,
          });
          break;
        }
        case "impulse-zone": {
          const interval = scene.modifier.intervalTicks ?? 240;
          if (tick % interval !== 0) break;
          const direction = scene.modifier.direction ?? [0, -1];
          const sign = scene.modifier.alternateDirection && Math.floor(tick / interval) % 2 === 1 ? -1 : 1;
          Body.setVelocity(entity.body, {
            x: entity.body.velocity.x + direction[0] * sign * 5.5 * scene.modifier.strength,
            y: entity.body.velocity.y + direction[1] * sign * 5.5 * scene.modifier.strength,
          });
          break;
        }
        case "reward-zone":
          break;
      }
    }

    Engine.update(engine, FIXED_STEP_MS);

    const used = new Set<number>();
    for (const [leftId, rightId] of candidates.sort((left, right) => left[0] - right[0] || left[1] - right[1])) {
      if (used.has(leftId) || used.has(rightId)) continue;
      const left = entities.get(leftId);
      const right = entities.get(rightId);
      if (!left || !right || left.tier.tier !== right.tier.tier) continue;
      const nextTier = getNextTier(route.tiers, left.tier.tier);
      if (!nextTier) continue;
      used.add(leftId);
      used.add(rightId);
      const totalMass = left.body.mass + right.body.mass;
      const position = {
        x: (left.body.position.x * left.body.mass + right.body.position.x * right.body.mass) / totalMass,
        y: (left.body.position.y * left.body.mass + right.body.position.y * right.body.mass) / totalMass,
      };
      const velocity = {
        x: (left.body.velocity.x * left.body.mass + right.body.velocity.x * right.body.mass) / totalMass * 0.72,
        y: (left.body.velocity.y * left.body.mass + right.body.velocity.y * right.body.mass) / totalMass * 0.72,
      };
      removeEntity(left);
      removeEntity(right);
      addEntity(nextTier, position.x, position.y, velocity.x, velocity.y);
      merges += 1;
    }
    candidates = [];

    if (entities.size > config.maximumDynamicBodies) {
      const victims = [...entities.values()]
        .sort((left, right) => left.tier.tier - right.tier.tier || left.id - right.id)
        .slice(0, Math.max(2, entities.size - config.maximumDynamicBodies));
      for (const victim of victims) removeEntity(victim);
      overloadRecoveries += 1;
    }
    peakDynamicBodies = Math.max(peakDynamicBodies, entities.size);

    for (const entity of entities.values()) {
      const stability = stabilizeDynamicBody(entity.body, entity.tier.collisionRadius, layout.launcher);
      if (stability === "boundary-recovered" || stability === "non-finite-reset") boundaryRecoveries += 1;
      if (!finiteBody(entity.body)) nonFiniteStates += 1;
      const margin = entity.tier.collisionRadius + 4;
      if (
        entity.body.position.x < -margin
        || entity.body.position.x > WORLD_WIDTH + margin
        || entity.body.position.y < -margin
        || entity.body.position.y > WORLD_HEIGHT + margin
      ) escapedBodies += 1;
    }

    if ((tick + 1) % 300 === 0) {
      saveCheckpoints += 1;
      const checkpoint = {
        schemaVersion: 6 as const,
        contentVersion: gameContent.version,
        sceneId: scene.id,
        layoutVariantId: layout.id,
        routeId: route.id,
        rngState: random.getState(),
        tick: tick + 1,
        nextTier: 1,
        orders: [{ tier: 1, reward: orderReward(route.tiers[0], route.rewardMultiplier), rewardMultiplier: route.rewardMultiplier }],
        highestTier,
        magnetCooldownTicks: 0,
        shakeCooldownTicks: 0,
        entities: [...entities.values()].map((entity) => ({
          tier: entity.tier.tier,
          x: entity.body.position.x,
          y: entity.body.position.y,
          velocityX: entity.body.velocity.x,
          velocityY: entity.body.velocity.y,
          angle: entity.body.angle,
          angularVelocity: entity.body.angularVelocity,
          ageTicks: tick + 1,
        })),
        updatedAt: tick + 1,
      };
      const roundTrip = JSON.parse(JSON.stringify(checkpoint));
      if (!RunSaveSchema.safeParse(roundTrip).success) saveValidationFailures += 1;
    }
  }

  Events.off(engine, "collisionStart", onCollision);
  Events.off(engine, "collisionActive", onCollision);
  const result: PhysicsSoakResult = {
    sceneId: scene.id,
    layoutId: layout.id,
    routeId: route.id,
    seed: seed >>> 0,
    ticks: config.ticks,
    simulatedMinutes: Number((config.ticks * FIXED_STEP_MS / 60_000).toFixed(2)),
    spawned,
    merges,
    overloadRecoveries,
    peakDynamicBodies,
    finalDynamicBodies: entities.size,
    highestTier,
    nonFiniteStates,
    escapedBodies,
    boundaryRecoveries,
    saveCheckpoints,
    saveValidationFailures,
    fingerprint: fingerprint(entities.values()),
  };
  Composite.clear(engine.world, false, true);
  Engine.clear(engine);
  return result;
}
