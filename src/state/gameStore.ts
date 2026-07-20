import { create } from "zustand";
import type { PalTier } from "../content/schemas";
import { defaultProfile, loadProfile, saveProfile, type Profile } from "../persistence/profile";

export type GamePhase = "intro" | "playing" | "paused" | "celebrating" | "completed";

export interface CompletionSummaryView {
  mergeCounts: Record<string, number>;
  ordersCompleted: number;
  coinsEarned: number;
}

export interface OrderView {
  id: string;
  pal: PalTier;
  reward: number;
  doubleReward: boolean;
}

export type OrderTransitionView = "idle" | "completing" | "refreshing";

export interface DeliveryFlightView {
  id: string;
  pal: PalTier;
  startXPercent: number;
  startYPixels: number;
}

export interface CoinFlightView {
  id: string;
  reward: number;
}

export interface MergeCoinFlightView extends CoinFlightView {
  startXPercent: number;
  startYPixels: number;
}

export interface MergeStickerView {
  id: string;
  label: "GOOD" | "AMAZING" | "UNBELIEVABLE";
  tier: number;
  startXPercent: number;
  startYPixels: number;
}

export interface DebugMetricsView {
  fps: number;
  tick: number;
  physicsMs: number;
  activeBodies: number;
  sleepingBodies: number;
  mergeQueue: number;
  drawCalls: number;
  triangles: number;
  rngState: number;
  contentVersion: string;
  routeId: string;
  layoutId: string;
  eventCount: number;
  recentEvent: string;
  textureSource: string;
}

interface GameViewState {
  phase: GamePhase;
  profile: Profile;
  nextPal: PalTier | null;
  orders: OrderView[];
  highestTier: number;
  entityCount: number;
  combo: number;
  overload: number;
  magnetCooldown: number;
  updraftCooldown: number;
  orderRescueAvailable: boolean;
  throwCooldown: number;
  throwCooldownTotal: number;
  orderTransition: OrderTransitionView;
  deliveryFlight: DeliveryFlightView | null;
  coinFlight: CoinFlightView | null;
  mergeCoinFlight: MergeCoinFlightView | null;
  mergeSticker: MergeStickerView | null;
  ordersCompletedThisRun: number;
  targetOrders: number;
  completionSummary: CompletionSummaryView;
  debug: DebugMetricsView;
  toast: string;
  setPhase: (phase: GamePhase) => void;
  patchView: (patch: Partial<Omit<GameViewState, "patchView" | "setPhase" | "applyProfile">>) => void;
  applyProfile: (profile: Profile) => void;
}

const initialProfile = typeof window === "undefined" ? defaultProfile : loadProfile();

let pendingProfileSave: Profile | null = null;
let profileSaveScheduled = false;

function flushPendingProfileSave() {
  const pending = pendingProfileSave;
  pendingProfileSave = null;
  profileSaveScheduled = false;
  if (pending) saveProfile(pending);
}

function scheduleProfileSave(profile: Profile) {
  pendingProfileSave = profile;
  if (profileSaveScheduled || typeof window === "undefined") return;
  profileSaveScheduled = true;
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(flushPendingProfileSave, { timeout: 750 });
  } else {
    globalThis.setTimeout(flushPendingProfileSave, 32);
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flushPendingProfileSave);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushPendingProfileSave();
  });
}

export const useGameStore = create<GameViewState>((set) => ({
  phase: "intro",
  profile: initialProfile,
  nextPal: null,
  orders: [],
  highestTier: initialProfile.bestTier,
  entityCount: 0,
  combo: 0,
  overload: 0,
  magnetCooldown: 0,
  updraftCooldown: 0,
  orderRescueAvailable: false,
  throwCooldown: 0,
  throwCooldownTotal: 1,
  orderTransition: "idle",
  deliveryFlight: null,
  coinFlight: null,
  mergeCoinFlight: null,
  mergeSticker: null,
  ordersCompletedThisRun: 0,
  targetOrders: 15,
  completionSummary: { mergeCounts: {}, ordersCompleted: 0, coinsEarned: 0 },
  debug: {
    fps: 0,
    tick: 0,
    physicsMs: 0,
    activeBodies: 0,
    sleepingBodies: 0,
    mergeQueue: 0,
    drawCalls: 0,
    triangles: 0,
    rngState: 0,
    contentVersion: "boot",
    routeId: "boot",
    layoutId: "boot",
    eventCount: 0,
    recentEvent: "session:boot",
    textureSource: "loading",
  },
  toast: "拖动瞄准，松手投掷",
  setPhase: (phase) => set({ phase }),
  patchView: (patch) => set(patch),
  applyProfile: (profile) => {
    set({ profile });
    scheduleProfileSave(profile);
  },
}));
