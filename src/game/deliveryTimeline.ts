export const DELIVERY_WAIT_TICKS = 60;
export const DELIVERY_FLIGHT_TICKS = 30;
export const COIN_FLIGHT_TICKS = 60;
export const ORDER_REFRESH_TICKS = 30;

export interface DeliveryTimeline {
  flightStartTick: number;
  flightEndTick: number;
  coinFlightStartTick: number;
  coinFlightEndTick: number;
  refreshEndTick: number;
}

export function deliveryTimeline(completedAtTick: number): DeliveryTimeline {
  const flightStartTick = completedAtTick + DELIVERY_WAIT_TICKS;
  const flightEndTick = flightStartTick + DELIVERY_FLIGHT_TICKS;
  const coinFlightStartTick = flightEndTick;
  const coinFlightEndTick = coinFlightStartTick + COIN_FLIGHT_TICKS;
  return {
    flightStartTick,
    flightEndTick,
    coinFlightStartTick,
    coinFlightEndTick,
    refreshEndTick: coinFlightEndTick + ORDER_REFRESH_TICKS,
  };
}
