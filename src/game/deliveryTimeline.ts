export const DELIVERY_WAIT_TICKS = 30;
export const DELIVERY_FLIGHT_TICKS = 30;
export const ORDER_REFRESH_TICKS = 30;

export interface DeliveryTimeline {
  flightStartTick: number;
  flightEndTick: number;
  refreshEndTick: number;
}

export function deliveryTimeline(completedAtTick: number): DeliveryTimeline {
  const flightStartTick = completedAtTick + DELIVERY_WAIT_TICKS;
  const flightEndTick = flightStartTick + DELIVERY_FLIGHT_TICKS;
  return {
    flightStartTick,
    flightEndTick,
    refreshEndTick: flightEndTick + ORDER_REFRESH_TICKS,
  };
}
