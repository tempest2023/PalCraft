import type { Body } from "matter-js";
import type { SensorZone } from "../content/schemas";

export class SceneSensorTracker {
  private readonly zonesByBodyId = new Map<number, SensorZone>();
  private readonly entityIdsByBodyId = new Map<number, string>();
  private readonly entityIdsByZoneId = new Map<string, Set<string>>();

  registerSensor(body: Body, zone: SensorZone) {
    this.zonesByBodyId.set(body.id, zone);
    this.entityIdsByZoneId.set(zone.id, new Set());
  }

  registerEntity(body: Body, entityId: string) {
    this.entityIdsByBodyId.set(body.id, entityId);
  }

  unregisterEntity(body: Body, entityId: string) {
    this.entityIdsByBodyId.delete(body.id);
    for (const occupants of this.entityIdsByZoneId.values()) occupants.delete(entityId);
  }

  updatePair(bodyA: Body, bodyB: Body, entering: boolean) {
    const zone = this.zonesByBodyId.get(bodyA.id) ?? this.zonesByBodyId.get(bodyB.id);
    if (!zone) return;
    const entityBody = this.zonesByBodyId.has(bodyA.id) ? bodyB : bodyA;
    const entityId = this.entityIdsByBodyId.get(entityBody.id);
    if (!entityId) return;
    const occupants = this.entityIdsByZoneId.get(zone.id);
    if (entering) occupants?.add(entityId);
    else occupants?.delete(entityId);
  }

  occupants(zoneId: string): ReadonlySet<string> {
    return this.entityIdsByZoneId.get(zoneId) ?? new Set();
  }
}
