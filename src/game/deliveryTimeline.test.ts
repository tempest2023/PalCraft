import { describe, expect, it } from "vitest";
import { COIN_FLIGHT_TICKS, DELIVERY_FLIGHT_TICKS, DELIVERY_WAIT_TICKS, ORDER_REFRESH_TICKS, ORDER_RESCUE_WAIT_TICKS, deliveryTimeline } from "./deliveryTimeline";

describe("order delivery timeline", () => {
  it("settles for a second, then flies the Pal and reward before refreshing", () => {
    expect([DELIVERY_WAIT_TICKS, DELIVERY_FLIGHT_TICKS, COIN_FLIGHT_TICKS, ORDER_REFRESH_TICKS]).toEqual([60, 30, 60, 30]);
    expect(deliveryTimeline(120)).toEqual({
      flightStartTick: 180,
      flightEndTick: 210,
      coinFlightStartTick: 210,
      coinFlightEndTick: 270,
      refreshEndTick: 300,
    });
  });

  it("lets manual rescue fly immediately after the five-second eligibility wait", () => {
    expect(ORDER_RESCUE_WAIT_TICKS).toBe(300);
    expect(deliveryTimeline(420, 0).flightStartTick).toBe(420);
  });
});
