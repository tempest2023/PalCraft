export const DELIVERY_WAIT_TICKS = 60;
export const DELIVERY_FLIGHT_TICKS = 30;
export const COIN_FLIGHT_TICKS = 60;
export const ORDER_REFRESH_TICKS = 30;
export const ORDER_RESCUE_WAIT_TICKS = 5 * 60;
export const DELIVERY_CONFIRM_TICKS = 6;
export const ORDER_PREVIEW_TICKS = 60;

export function isOrderPreviewComplete(currentTick: number, orderCreatedAtTick: number) {
  return currentTick - orderCreatedAtTick >= ORDER_PREVIEW_TICKS;
}

export function isManualDeliveryReady(currentTick: number, orderCreatedAtTick: number, palBornAtTick: number) {
  const sharedStartTick = Math.max(orderCreatedAtTick, palBornAtTick);
  return currentTick - sharedStartTick >= ORDER_RESCUE_WAIT_TICKS;
}

export interface DeliveryTimeline {
  flightStartTick: number;
  flightEndTick: number;
  coinFlightStartTick: number;
  coinFlightEndTick: number;
  refreshEndTick: number;
}

export function deliveryTimeline(completedAtTick: number, waitTicks = DELIVERY_WAIT_TICKS): DeliveryTimeline {
  const flightStartTick = completedAtTick + Math.max(0, waitTicks);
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
