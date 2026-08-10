import { isTauri } from "@tauri-apps/api/core";
import { APP_VERSION } from "../appVersion";
import type { Language } from "../seoLocalization";
import { acquisitionChannels, resolveAcquisitionChannel } from "./attribution";

const FIRST_OPEN_KEY = "palcraft.analytics.first-open.v1";
const runtimePlatforms = ["web", "windows", "macos", "linux", "ios", "android"] as const;
const analyticsLanguages = ["zh-CN", "ja-JP", "en-US"] as const;
type GameAnalyticsSdk = typeof import("gameanalytics").GameAnalytics;

let sdk: GameAnalyticsSdk | null = null;
let initializePromise: Promise<boolean> | null = null;
let initialized = false;
let enabled = false;
let desiredLanguage: Language = "zh-CN";
let pendingGameStart = "";

function runtimePlatform(): (typeof runtimePlatforms)[number] {
  if (!isTauri()) return "web";
  const userAgent = navigator.userAgent.toLowerCase();
  if (userAgent.includes("android")) return "android";
  if (/iphone|ipad|ipod/.test(userAgent)) return "ios";
  if (userAgent.includes("windows")) return "windows";
  if (userAgent.includes("mac os") || userAgent.includes("macintosh")) return "macos";
  return "linux";
}

function sanitizedEventPart(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9_-]+/g, "_").slice(0, 48) || "unknown";
}

function markFirstOpen(GameAnalytics: GameAnalyticsSdk) {
  try {
    if (localStorage.getItem(FIRST_OPEN_KEY)) return;
    GameAnalytics.addDesignEvent("acquisition:first_open");
    localStorage.setItem(FIRST_OPEN_KEY, new Date().toISOString());
  } catch {
    // The SDK session remains useful when browser storage is unavailable.
    GameAnalytics.addDesignEvent("acquisition:first_open");
  }
}

async function loadSdk() {
  const runtimeModule = await import("gameanalytics");
  // gameanalytics@5 exposes this namespace at runtime, although its declaration
  // file incorrectly advertises the class itself as a named ESM export.
  return (runtimeModule as typeof runtimeModule & {
    gameanalytics: { GameAnalytics: GameAnalyticsSdk };
  }).gameanalytics.GameAnalytics;
}

function initialize() {
  if (initialized) return Promise.resolve(true);
  if (initializePromise) return initializePromise;
  const gameKey = import.meta.env.VITE_GAMEANALYTICS_GAME_KEY?.trim();
  const secretKey = import.meta.env.VITE_GAMEANALYTICS_SECRET_KEY?.trim();
  if (!gameKey || !secretKey) return Promise.resolve(false);

  initializePromise = loadSdk().then((GameAnalytics) => {
    if (!enabled) return false;
    const channel = resolveAcquisitionChannel(
      window.location.href,
      document.referrer,
      import.meta.env.VITE_DISTRIBUTION_CHANNEL,
    );
    GameAnalytics.configureAvailableCustomDimensions01([...acquisitionChannels]);
    GameAnalytics.configureAvailableCustomDimensions02([...runtimePlatforms]);
    GameAnalytics.configureAvailableCustomDimensions03([...analyticsLanguages]);
    GameAnalytics.configureBuild(APP_VERSION);
    GameAnalytics.setCustomDimension01(channel);
    GameAnalytics.setCustomDimension02(runtimePlatform());
    GameAnalytics.setCustomDimension03(desiredLanguage);
    GameAnalytics.enableHealthEvent(false);
    GameAnalytics.setEnabledEventSubmission(true);
    GameAnalytics.initialize(gameKey, secretKey);
    sdk = GameAnalytics;
    initialized = true;
    markFirstOpen(GameAnalytics);
    if (pendingGameStart) {
      GameAnalytics.addDesignEvent(`game:started:${sanitizedEventPart(pendingGameStart)}`);
      pendingGameStart = "";
    }
    return true;
  }).finally(() => {
    if (!initialized) initializePromise = null;
  });
  return initializePromise;
}

export function syncAnonymousAnalytics(consented: boolean, language: Language) {
  desiredLanguage = language;
  if (!consented) {
    enabled = false;
    pendingGameStart = "";
    if (initialized) sdk?.setEnabledEventSubmission(false);
    return;
  }
  enabled = true;
  if (initialized) {
    sdk?.setEnabledEventSubmission(true);
    sdk?.setCustomDimension03(language);
    return;
  }
  void initialize().catch(() => {
    // Analytics must never interrupt the game when the third-party SDK fails.
  });
}

export function trackGameStarted(sceneId: string) {
  if (!enabled) return;
  if (!initialized) {
    pendingGameStart = sceneId;
    void initialize().catch(() => {
      // Keep gameplay independent from analytics availability.
    });
    return;
  }
  sdk?.addDesignEvent(`game:started:${sanitizedEventPart(sceneId)}`);
}
