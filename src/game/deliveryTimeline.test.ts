import { describe, expect, it } from "vitest";
import { DELIVERY_FLIGHT_TICKS, DELIVERY_WAIT_TICKS, ORDER_REFRESH_TICKS, deliveryTimeline } from "./deliveryTimeline";

describe("order delivery timeline", () => {
  it("waits, flies, and refreshes for half a second each at 60 Hz", () => {
    expect([DELIVERY_WAIT_TICKS, DELIVERY_FLIGHT_TICKS, ORDER_REFRESH_TICKS]).toEqual([30, 30, 30]);
    expect(deliveryTimeline(120)).toEqual({
      flightStartTick: 150,
      flightEndTick: 180,
      refreshEndTick: 210,
    });
  });
});
