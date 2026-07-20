import { describe, expect, it } from "vitest";
import { COIN_FLIGHT_TICKS, DELIVERY_FLIGHT_TICKS, DELIVERY_WAIT_TICKS, ORDER_PREVIEW_TICKS, ORDER_REFRESH_TICKS, ORDER_RESCUE_WAIT_TICKS, deliveryTimeline, isManualDeliveryReady, isOrderPreviewComplete } from "./deliveryTimeline";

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

  it("restarts the manual-delivery wait for every new order", () => {
    expect(isManualDeliveryReady(1_099, 800, 100)).toBe(false);
    expect(isManualDeliveryReady(1_100, 800, 100)).toBe(true);
  });

  it("waits from the target spawn when it appears after the order", () => {
    expect(isManualDeliveryReady(799, 100, 500)).toBe(false);
    expect(isManualDeliveryReady(800, 100, 500)).toBe(true);
  });

  it("keeps every new order visible for a full second before auto-delivery", () => {
    expect(ORDER_PREVIEW_TICKS).toBe(60);
    expect(isOrderPreviewComplete(959, 900)).toBe(false);
    expect(isOrderPreviewComplete(960, 900)).toBe(true);
  });
});
