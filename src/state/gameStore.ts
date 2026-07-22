import { create } from "zustand";
import {
  getAchievement,
  reconcileAchievements,
  withAchievementsViewed,
  withAchievementUnlocked,
  withAllAchievementsUnlocked,
} from "../achievements/catalog";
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
  achievementQueue: string[];
  setPhase: (phase: GamePhase) => void;
  patchView: (patch: Partial<Omit<GameViewState, "patchView" | "setPhase" | "applyProfile" | "dismissAchievement" | "clearAchievementQueue" | "markAchievementsViewed" | "setAchievementUnlocked" | "setAllAchievementsUnlocked">>) => void;
  applyProfile: (profile: Profile) => void;
  dismissAchievement: () => void;
  clearAchievementQueue: () => void;
  markAchievementsViewed: () => void;
  setAchievementUnlocked: (id: string, unlocked: boolean) => void;
  setAllAchievementsUnlocked: (unlocked: boolean) => void;
}

const loadedProfile = typeof window === "undefined" ? defaultProfile : loadProfile();
const initialAchievementState = reconcileAchievements(loadedProfile);
const initialProfile = initialAchievementState.profile;
if (typeof window !== "undefined" && initialProfile !== loadedProfile) saveProfile(initialProfile);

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
  toast: "",
  achievementQueue: [],
  setPhase: (phase) => set({ phase }),
  patchView: (patch) => set(patch),
  applyProfile: (profile) => {
    const reconciled = reconcileAchievements(profile);
    set((state) => ({
      profile: reconciled.profile,
      achievementQueue: [
        ...state.achievementQueue,
        ...reconciled.newlyUnlocked
          .map((definition) => definition.id)
          .filter((id) => !state.achievementQueue.includes(id)),
      ],
    }));
    scheduleProfileSave(reconciled.profile);
  },
  dismissAchievement: () => set((state) => ({ achievementQueue: state.achievementQueue.slice(1) })),
  clearAchievementQueue: () => set({ achievementQueue: [] }),
  markAchievementsViewed: () => set((state) => {
    const profile = withAchievementsViewed(state.profile);
    if (profile === state.profile) return state;
    scheduleProfileSave(profile);
    return { profile };
  }),
  setAchievementUnlocked: (id, unlocked) => set((state) => {
    if (!getAchievement(id)) return state;
    const profile = withAchievementUnlocked(state.profile, id, unlocked);
    if (profile !== state.profile) scheduleProfileSave(profile);
    return {
      profile,
      achievementQueue: unlocked
        ? [...state.achievementQueue.filter((queuedId) => queuedId !== id), id]
        : state.achievementQueue.filter((queuedId) => queuedId !== id),
    };
  }),
  setAllAchievementsUnlocked: (unlocked) => set((state) => {
    const profile = withAllAchievementsUnlocked(state.profile, unlocked);
    if (profile !== state.profile) scheduleProfileSave(profile);
    return { profile, achievementQueue: unlocked ? state.achievementQueue : [] };
  }),
}));
