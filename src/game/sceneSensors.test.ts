import { describe, expect, it } from "vitest";
import { Bodies, Body, Composite, Engine, Events, type IEventCollision } from "matter-js";
import { getSensorZone } from "../content/sceneCompiler";
import { sceneLayouts } from "../content/sceneLayouts";
import { SceneSensorTracker } from "./sceneSensors";

describe("scene sensor tracker", () => {
  it("tracks entry and exit through real Matter sensor events", () => {
    const engine = Engine.create();
    engine.gravity.scale = 0;
    const tracker = new SceneSensorTracker();
    const zone = getSensorZone(sceneLayouts["verdant-basin"][0], "delivery");
    if (zone.geometry.shape !== "rectangle") throw new Error("Expected rectangular delivery zone");
    const sensor = Bodies.rectangle(zone.geometry.x, zone.geometry.y, zone.geometry.width, zone.geometry.height, {
      isStatic: true,
      isSensor: true,
    });
    const entity = Bodies.circle(zone.geometry.x, zone.geometry.y, 20);
    tracker.registerSensor(sensor, zone);
    tracker.registerEntity(entity, "pal-test");
    Events.on(engine, "collisionStart", (event: IEventCollision<Engine>) => {
      for (const pair of event.pairs) tracker.updatePair(pair.bodyA, pair.bodyB, true);
    });
    Events.on(engine, "collisionEnd", (event: IEventCollision<Engine>) => {
      for (const pair of event.pairs) tracker.updatePair(pair.bodyA, pair.bodyB, false);
    });
    Composite.add(engine.world, [sensor, entity]);

    Engine.update(engine, 1000 / 60);
    expect(tracker.occupants(zone.id)).toContain("pal-test");

    Body.setPosition(entity, { x: 40, y: 300 });
    Engine.update(engine, 1000 / 60);
    expect(tracker.occupants(zone.id)).not.toContain("pal-test");
  });
});
