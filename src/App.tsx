import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { flushSync } from "react-dom";
import { syncAnonymousAnalytics, trackGameStarted } from "./analytics/gameAnalytics";
import { indexRouteNamesByPalId, isTierDiscovered } from "./content/archive";
import { versionedAssetUrl } from "./content/assetCatalog";
import { AchievementPage, AchievementToast } from "./achievements/AchievementPage";
import { AchievementDevPage } from "./achievements/AchievementDevPage";
import { AchievementIcon, AchievementMenuBadge } from "./achievements/AchievementIcon";
import { getAchievement, unreadAchievementCount } from "./achievements/catalog";
import { APP_VERSION } from "./appVersion";
import type { RuntimeContent } from "./content/runtimeContent";
import { nextSelectionSeed, recordRecentRoute, selectRuntimeRoute } from "./content/routeSelection";
import {
  magnetCooldownTicks,
  isSkillUnlocked,
  isUpgradeUnlocked,
  rerollCost,
  sceneUnlockProgress,
  updraftCooldownTicks,
  upgradeCost,
  upgradeEffectDescription,
  upgradeUnlockDescription,
  skillsUnlockedByScene,
  upgrades,
} from "./content/progression";
import type { MergeRoute, PalTier, SceneDefinition } from "./content/schemas";
import { GameBoard } from "./game/GameBoard";
import type { GameSession } from "./game/GameSession";
import {
  DEFAULT_PAL_OUTLINE_WIDTH,
  MAX_PAL_OUTLINE_WIDTH,
  normalizePalOutlineWidth,
} from "./game/palVisualPool";
import { formatCompactCoins, spawnWeightsForHighestTier, tierRarityLabel } from "./game/rules";
import {
  getPalDexNumber,
  getPalName,
  languageOptions,
  localizeRuntimeContent,
  localizeUpgrade,
  seoContentByLanguage,
  seoPathForLanguage,
  translate,
  type Language,
} from "./i18n";
import { LegalPage, type LegalPageId } from "./legal/LegalPage";
import { createDefaultProfile, tutorialComplete, type PlayerSettings } from "./persistence/profile";
import { reconcileRunSave, selectionFromRun } from "./persistence/runCompatibility";
import { clearRunSave, loadRunSave, saveRun } from "./persistence/runSave";
import {
  detectEdgeBackSwipe,
  isHorizontalBackSwipeCandidate,
  type GesturePoint,
} from "./platform/navigationGestures";
import { isIOSDevice, useResponsiveViewport } from "./responsiveViewport";
import { useGameStore } from "./state/gameStore";
import { isAudioUnlocked, preloadFeedbackAudio, setBackgroundMusic, stopBackgroundMusic, unlockAudio } from "./platform/feedback";

function freshSelectionSeed() {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    if (values[0] !== 0) return values[0];
  }
  return (Date.now() ^ 0x9e3779b9) >>> 0;
}

function compatibleRoutes(scene: SceneDefinition, routes: readonly MergeRoute[]) {
  return scene.approvedRouteIds
    .map((routeId) => routes.find((route) => route.id === routeId))
    .filter((route): route is MergeRoute => Boolean(route));
}

function initialSelection(profile: ReturnType<typeof useGameStore.getState>["profile"], content: RuntimeContent) {
  const run = loadRunSave();
  const compatibleRun = reconcileRunSave(run, content);
  if (compatibleRun && (
    compatibleRun.contentVersion !== run?.contentVersion
    || compatibleRun.layoutVariantId !== run?.layoutVariantId
  )) saveRun(compatibleRun);
  const fallbackScene = content.scenes.find((scene) => scene.unlock.minCompletedRoutes === 0 && scene.unlock.minBestTier === 1)
    ?? content.scenes[0];
  const savedScene = content.scenes.find((scene) => scene.id === compatibleRun?.sceneId);
  const savedSceneIndex = savedScene ? content.scenes.indexOf(savedScene) : -1;
  const savedSceneUnlocked = savedSceneIndex <= 0
    || profile.completedSceneIds.includes(content.scenes[savedSceneIndex - 1]?.id ?? "");
  const selectedScene = savedScene && savedSceneUnlocked && savedScene.campaign.available ? savedScene : fallbackScene;
  const selectedRoute = content.routes.find((route) => route.id === compatibleRun?.routeId);
  const seed = compatibleRun?.rngState ?? freshSelectionSeed();
  const route = selectedRoute && selectedScene.approvedRouteIds.includes(selectedRoute.id)
    ? selectedRoute
    : selectRuntimeRoute(selectedScene, content.routes, profile, seed);
  return { sceneId: selectedScene.id, routeId: route.id, seed };
}

function modifierLabel(scene: SceneDefinition) {
  return scene.modifier.label;
}

function setMetaContent(selector: string, content: string) {
  document.head.querySelector<HTMLMetaElement>(selector)?.setAttribute("content", content);
}

function PalPortrait({ tier, revision, size = "medium", unknown = false, unknownLabel = "未知帕鲁" }: { tier: PalTier; revision: string; size?: "small" | "medium" | "large"; unknown?: boolean; unknownLabel?: string }) {
  return (
    <span
      className={`pal-portrait pal-portrait--${size}`}
      style={{ "--pal-color": tier.color, "--pal-accent": tier.accent } as CSSProperties}
    >
      <img src={unknown ? "/assets/ui/unknown-pal.svg" : versionedAssetUrl(`/assets/pals/${tier.palId}/portrait.png`, revision)} alt={unknown ? unknownLabel : tier.displayName} />
    </span>
  );
}

const UI_ASSET_ROOT = "/assets/ui/generated";
const ACHIEVEMENT_TOAST_DURATION_MS = 3600;
const REDUCED_MOTION_ACHIEVEMENT_TOAST_DURATION_MS = 2000;

function UiIcon({ name, alt = "" }: { name: string; alt?: string }) {
  return <img className="ui-icon" src={`${UI_ASSET_ROOT}/${name}.png`} alt={alt} />;
}

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg className="sound-icon" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M5 12h6l7-6v20l-7-6H5z" />
      {muted
        ? <path d="m23 12 6 8m0-8-6 8" />
        : <><path d="M22 11c2.7 2.7 2.7 7.3 0 10" /><path d="M26 7c4.8 4.8 4.8 13.2 0 18" /></>}
    </svg>
  );
}

function tierRarityClass(tier: number) {
  return tier >= 4 ? `tier-rarity tier-rarity--${Math.min(tier, 7)}` : "tier-rarity";
}

type AppScreen = "home" | "map" | "research" | "archive" | "achievements" | "routes" | "guide" | "settings" | "dev" | "dev-achievements" | "game" | LegalPageId;
type AmbientTheme = "forest" | "bamboo" | "ocean" | "volcano" | "desert" | "snow" | "sakura" | "crystal" | "sky" | "world-tree" | "restricted";
type PageTransitionDirection = "forward" | "back";

const screenDepth: Readonly<Record<AppScreen, number>> = {
  home: 0,
  map: 1,
  research: 1,
  archive: 1,
  achievements: 1,
  routes: 1,
  guide: 1,
  settings: 1,
  privacy: 2,
  terms: 2,
  copyright: 2,
  dev: 1,
  "dev-achievements": 2,
  game: 2,
};

const backScreenByScreen: Partial<Readonly<Record<AppScreen, AppScreen>>> = {
  map: "home",
  research: "home",
  archive: "home",
  achievements: "home",
  routes: "home",
  guide: "home",
  settings: "home",
  privacy: "settings",
  terms: "settings",
  copyright: "settings",
  dev: "home",
  "dev-achievements": "dev",
};

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { finished: Promise<void> };
};

type NativeBackWindow = Window & {
  __PALCRAFT_HANDLE_NATIVE_BACK__?: () => boolean;
};

const ambientThemeBySceneId: Readonly<Record<string, AmbientTheme>> = {
  "wind-island": "forest",
  "bamboo-valley": "bamboo",
  "tide-islands": "ocean",
  "obsidian-wastes": "volcano",
  "sandstone-plateau": "desert",
  "silver-snow": "snow",
  "sakura-island": "sakura",
  "fallen-realm": "crystal",
  "sunshine-realm": "sky",
  "world-tree": "world-tree",
  "wildlife-sanctuary-1": "restricted",
  "wildlife-sanctuary-2": "restricted",
  "wildlife-sanctuary-3": "restricted",
  "oil-rig": "restricted",
};

const ambientParticles = [
  [8, 17, -1.6, 10.8, -18], [16, 36, -7.2, 13.4, 22], [25, 69, -4.8, 11.7, -12],
  [34, 24, -9.1, 14.2, 17], [43, 82, -2.5, 12.6, -20], [57, 14, -6.4, 13.8, 16],
  [65, 58, -10.2, 15.1, -14], [73, 31, -3.7, 11.2, 21], [81, 77, -8.3, 14.5, -19],
  [90, 21, -5.6, 12.1, 14], [12, 88, -11.4, 15.6, 18], [29, 48, -6.9, 13.1, -21],
  [70, 91, -1.1, 11.9, 13], [94, 54, -9.7, 14.8, -16],
] as const;

function ambientThemeForScene(scene: SceneDefinition): AmbientTheme {
  const knownTheme = ambientThemeBySceneId[scene.id];
  if (knownTheme) return knownTheme;
  if (scene.biomeTags.includes("water")) return "ocean";
  if (scene.biomeTags.includes("ice")) return "snow";
  if (scene.biomeTags.includes("fire")) return "volcano";
  if (scene.biomeTags.includes("ground")) return "desert";
  if (scene.biomeTags.includes("flying")) return "sky";
  return "forest";
}

function AmbientStage({ theme }: { theme: AmbientTheme }) {
  return (
    <div className={`ambient-stage ambient-stage--${theme}`} aria-hidden="true">
      <div className="ambient-atmosphere" />
      <div className="ambient-silhouette ambient-silhouette--left">
        <i className="ambient-ridge ambient-ridge--far" />
        <i className="ambient-ridge ambient-ridge--near" />
        <i className="ambient-landmark ambient-landmark--one" />
        <i className="ambient-landmark ambient-landmark--two" />
      </div>
      <div className="ambient-silhouette ambient-silhouette--right">
        <i className="ambient-ridge ambient-ridge--far" />
        <i className="ambient-ridge ambient-ridge--near" />
        <i className="ambient-landmark ambient-landmark--one" />
        <i className="ambient-landmark ambient-landmark--two" />
      </div>
      <div className="ambient-particles">
        {ambientParticles.map(([x, y, delay, duration, drift], index) => (
          <i
            key={index}
            className="ambient-particle"
            style={{
              "--particle-x": `${x}%`,
              "--particle-y": `${y}%`,
              "--particle-delay": `${delay}s`,
              "--particle-duration": `${duration}s`,
              "--particle-drift": `${drift}px`,
            } as CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}

const DEV_PAL_OUTLINE_STORAGE_KEY = "palcraft:dev:pal-outline-width";

function loadDevPalOutlineWidth() {
  if (!import.meta.env.DEV || typeof window === "undefined") return DEFAULT_PAL_OUTLINE_WIDTH;
  try {
    const saved = Number(window.localStorage.getItem(DEV_PAL_OUTLINE_STORAGE_KEY));
    return window.localStorage.getItem(DEV_PAL_OUTLINE_STORAGE_KEY) === null
      ? DEFAULT_PAL_OUTLINE_WIDTH
      : Math.round(normalizePalOutlineWidth(saved) * 10) / 10;
  } catch {
    return DEFAULT_PAL_OUTLINE_WIDTH;
  }
}

function App({ runtimeContent }: { runtimeContent: RuntimeContent }) {
  useResponsiveViewport();
  const runsOnIOS = useMemo(
    () => typeof navigator !== "undefined" && isIOSDevice(navigator),
    [],
  );
  const language = useGameStore((state) => state.profile.settings.language);
  const t = useCallback(
    (source: string, variables?: Readonly<Record<string, string | number>>) => translate(language, source, variables),
    [language],
  );
  const content = useMemo(() => localizeRuntimeContent(runtimeContent, language), [language, runtimeContent]);
  const assetRevision = runtimeContent.contentHash;
  const routes = content.routes;
  const scenes = content.scenes;
  const mainlineScenes = useMemo(() => scenes.filter((scene) => scene.campaign.kind === "mainline"), [scenes]);
  const grasslandScene = mainlineScenes[0] ?? scenes[0];
  const runtimeRouteIds = useMemo(() => new Set(routes.map((route) => route.id)), [routes]);
  const palCatalog = useMemo(() => {
    const byId = new Map<string, PalTier>();
    for (const route of routes) for (const tier of route.tiers) if (!byId.has(tier.palId)) byId.set(tier.palId, tier);
    return [...byId.values()].map((pal) => ({ ...pal, id: pal.palId, gameplay: { rarity: pal.rarity } }));
  }, [routes]);
  const sessionRef = useRef<GameSession | null>(null);
  const doubleOrderOverrideRef = useRef(false);
  const unlockedScenesAtStart = useRef<Set<string>>(new Set());
  const completedScenesAtStart = useRef<Set<string>>(new Set());
  const [selection, setSelection] = useState(() => initialSelection(useGameStore.getState().profile, runtimeContent));
  const [sessionEpoch, setSessionEpoch] = useState(0);
  const [screen, setScreen] = useState<AppScreen>("home");
  const [routePanelOpen, setRoutePanelOpen] = useState(false);
  const [storyOpen, setStoryOpen] = useState(() => !useGameStore.getState().profile.homeStorySeen);
  const [audioPromptOpen, setAudioPromptOpen] = useState(
    () => {
      const initialSettings = useGameStore.getState().profile.settings;
      return initialSettings.analyticsConsentAsked
        && initialSettings.soundEnabled
        && !isAudioUnlocked();
    },
  );
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [audioUnlockFailed, setAudioUnlockFailed] = useState(false);
  const [analyticsConsentOpen, setAnalyticsConsentOpen] = useState(
    () => !useGameStore.getState().profile.settings.analyticsConsentAsked,
  );
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [doubleOrderControlVisible, setDoubleOrderControlVisible] = useState(false);
  const [doubleOrderOverride, setDoubleOrderOverride] = useState(false);
  const [palOutlineControlVisible, setPalOutlineControlVisible] = useState(false);
  const [palOutlineWidth, setPalOutlineWidth] = useState(loadDevPalOutlineWidth);
  const startRequested = useRef(false);
  const phase = useGameStore((state) => state.phase);
  const setPhase = useGameStore((state) => state.setPhase);
  const profile = useGameStore((state) => state.profile);
  const applyProfile = useGameStore((state) => state.applyProfile);
  const nextPal = useGameStore((state) => state.nextPal);
  const orders = useGameStore((state) => state.orders);
  const highestTier = useGameStore((state) => state.highestTier);
  const combo = useGameStore((state) => state.combo);
  const magnetCooldown = useGameStore((state) => state.magnetCooldown);
  const updraftCooldown = useGameStore((state) => state.updraftCooldown);
  const orderRescueAvailable = useGameStore((state) => state.orderRescueAvailable);
  const throwCooldown = useGameStore((state) => state.throwCooldown);
  const throwCooldownTotal = useGameStore((state) => state.throwCooldownTotal);
  const orderTransition = useGameStore((state) => state.orderTransition);
  const deliveryFlight = useGameStore((state) => state.deliveryFlight);
  const coinFlight = useGameStore((state) => state.coinFlight);
  const mergeCoinFlight = useGameStore((state) => state.mergeCoinFlight);
  const mergeSticker = useGameStore((state) => state.mergeSticker);
  const ordersCompletedThisRun = useGameStore((state) => state.ordersCompletedThisRun);
  const targetOrders = useGameStore((state) => state.targetOrders);
  const completionSummary = useGameStore((state) => state.completionSummary);
  const debug = useGameStore((state) => state.debug);
  const achievementQueue = useGameStore((state) => state.achievementQueue);
  const dismissAchievement = useGameStore((state) => state.dismissAchievement);
  const clearAchievementQueue = useGameStore((state) => state.clearAchievementQueue);
  const markAchievementsViewed = useGameStore((state) => state.markAchievementsViewed);
  const setAchievementUnlocked = useGameStore((state) => state.setAchievementUnlocked);
  const setAllAchievementsUnlocked = useGameStore((state) => state.setAllAchievementsUnlocked);
  const activeAchievementId = achievementQueue[0] ?? "";
  const activeAchievement = getAchievement(activeAchievementId);
  const unreadAchievements = unreadAchievementCount(profile);

  const navigateTo = useCallback((nextScreen: AppScreen, requestedDirection?: PageTransitionDirection) => {
    if (nextScreen === screen) return;
    const direction = requestedDirection
      ?? (screenDepth[nextScreen] < screenDepth[screen] ? "back" : "forward");
    const root = document.documentElement;
    const reduceMotion = profile.settings.reducedMotion
      || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const updateScreen = () => {
      flushSync(() => setScreen(nextScreen));
      setVolumeOpen(false);
    };

    root.dataset.pageTransition = direction;
    const transitionDocument = document as ViewTransitionDocument;
    if (!reduceMotion && transitionDocument.startViewTransition) {
      root.dataset.pageTransitionNative = "true";
      const cleanup = () => {
        if (root.dataset.pageTransition === direction) delete root.dataset.pageTransition;
        delete root.dataset.pageTransitionNative;
      };
      try {
        const transition = transitionDocument.startViewTransition(updateScreen);
        void transition.finished.then(cleanup, cleanup);
        return;
      } catch {
        cleanup();
        root.dataset.pageTransition = direction;
      }
    }

    delete root.dataset.pageTransitionNative;
    updateScreen();
    window.setTimeout(() => {
      if (root.dataset.pageTransition === direction) delete root.dataset.pageTransition;
    }, reduceMotion ? 0 : 420);
  }, [profile.settings.reducedMotion, screen]);

  const currentScene = scenes.find((scene) => scene.id === selection.sceneId) ?? grasslandScene;
  const availableRoutes = useMemo(() => compatibleRoutes(currentScene, routes), [currentScene, routes]);
  const currentRoute = routes.find((route) => route.id === selection.routeId) ?? availableRoutes[0] ?? routes[0];
  const spawnPool = useMemo(() => {
    const weights = spawnWeightsForHighestTier(highestTier);
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    return currentRoute.tiers.slice(0, weights.length).map((tier, index) => ({
      tier,
      probability: total > 0 ? ((weights[index] ?? 0) / total) * 100 : 0,
    }));
  }, [currentRoute, highestTier]);
  const discoveredPalIds = useMemo(() => new Set(profile.discoveredPalIds), [profile.discoveredPalIds]);
  const archiveRoutesByPalId = useMemo(() => indexRouteNamesByPalId(routes), [routes]);
  const sceneUnlocks = useMemo(
    () => new Map(scenes.map((scene) => {
      const progress = sceneUnlockProgress(scene, profile, runtimeRouteIds);
      const mainlineIndex = mainlineScenes.findIndex((candidate) => candidate.id === scene.id);
      const previousScene = mainlineIndex > 0 ? mainlineScenes[mainlineIndex - 1] : undefined;
      const unlocked = scene.campaign.available
        && scene.campaign.kind === "mainline"
        && (mainlineIndex === 0 || Boolean(previousScene && profile.completedSceneIds.includes(previousScene.id)));
      return [scene.id, { ...progress, unlocked }];
    })),
    [mainlineScenes, profile.bestTier, profile.completedSceneIds, profile.routesCompleted, runtimeRouteIds, scenes],
  );
  const sceneStyle = {
    "--scene-sky": currentScene.palette.sky,
    "--scene-ground": currentScene.palette.ground,
    "--scene-boundary": currentScene.palette.boundary,
    "--scene-accent": currentScene.palette.accent,
  } as CSSProperties;
  const ambientTheme = ambientThemeForScene(currentScene);
  const newlyUnlockedScenes = phase === "completed"
    ? mainlineScenes.filter((scene) => sceneUnlocks.get(scene.id)?.unlocked && !unlockedScenesAtStart.current.has(scene.id))
    : [];
  const newlyUnlockedSkills = phase === "completed" && !completedScenesAtStart.current.has(currentScene.id)
    ? skillsUnlockedByScene(currentScene.id)
    : [];
  const magnetUnlocked = isSkillUnlocked("magnet", profile);
  const updraftUnlocked = isSkillUnlocked("updraft", profile);

  useEffect(() => {
    if (screen !== "game") return;
    setRoutePanelOpen(true);
    const timer = window.setTimeout(() => setRoutePanelOpen(false), 1500);
    return () => window.clearTimeout(timer);
  }, [screen, sessionEpoch, currentRoute.id]);

  useEffect(() => {
    void preloadFeedbackAudio();
  }, []);

  useEffect(() => {
    const seo = seoContentByLanguage[language];
    document.documentElement.lang = language;
    document.title = seo.title;
    setMetaContent('meta[name="description"]', seo.description);
    setMetaContent('meta[property="og:locale"]', seo.ogLocale);
    setMetaContent('meta[property="og:title"]', seo.socialTitle);
    setMetaContent('meta[property="og:description"]', seo.socialDescription);
    setMetaContent('meta[property="og:image:alt"]', seo.imageAlt);
    setMetaContent('meta[name="twitter:title"]', seo.socialTitle);
    setMetaContent('meta[name="twitter:description"]', seo.socialDescription);

    const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const pageUrl = new URL(seo.path, window.location.origin).href;
    if (canonical) {
      canonical.href = pageUrl;
      setMetaContent('meta[property="og:url"]', pageUrl);
    }
    const structuredData = document.head.querySelector<HTMLScriptElement>('script[data-seo="structured-data"]');
    if (structuredData?.textContent) {
      try {
        const schema = JSON.parse(structuredData.textContent) as Record<string, unknown>;
        structuredData.textContent = JSON.stringify({
          ...schema,
          name: seo.heading,
          description: seo.description,
          url: pageUrl,
          keywords: seo.keywords.join(", "),
          genre: seo.genres,
          inLanguage: language,
        });
      } catch {
        // Static metadata remains valid if an extension rewrites the JSON-LD block.
      }
    }
  }, [language]);

  useEffect(() => {
    setBackgroundMusic(screen === "game" ? "game" : "menu", profile.settings);
  }, [profile.settings.musicVolume, profile.settings.soundEnabled, screen]);

  useEffect(() => {
    syncAnonymousAnalytics(
      profile.settings.analyticsConsentAsked && profile.settings.analyticsEnabled,
      language,
    );
  }, [language, profile.settings.analyticsConsentAsked, profile.settings.analyticsEnabled]);

  useEffect(() => () => stopBackgroundMusic(), []);

  useEffect(() => {
    if (!activeAchievementId) return;
    if (!activeAchievement) {
      dismissAchievement();
      return;
    }
    const timer = window.setTimeout(
      dismissAchievement,
      profile.settings.reducedMotion
        ? REDUCED_MOTION_ACHIEVEMENT_TOAST_DURATION_MS
        : ACHIEVEMENT_TOAST_DURATION_MS,
    );
    return () => window.clearTimeout(timer);
  }, [activeAchievementId, activeAchievement, dismissAchievement, profile.settings.reducedMotion]);

  const handleSessionReady = useCallback((session: GameSession) => {
    sessionRef.current = session;
    session.setDoubleOrderOverride(doubleOrderOverrideRef.current);
    if (startRequested.current) {
      session.start();
      useGameStore.getState().setPhase("playing");
    }
  }, []);

  const chooseScene = (scene: SceneDefinition) => {
    if (phase === "playing" || phase === "paused") return;
    if (!sceneUnlocks.get(scene.id)?.unlocked) return;
    const seed = nextSelectionSeed(selection.seed);
    const route = selectRuntimeRoute(scene, routes, profile, seed);
    setSelection({ sceneId: scene.id, routeId: route.id, seed });
    setSessionEpoch((value) => value + 1);
    setPhase("intro");
  };

  const start = () => {
    unlockedScenesAtStart.current = new Set(
      scenes.filter((scene) => sceneUnlocks.get(scene.id)?.unlocked).map((scene) => scene.id),
    );
    completedScenesAtStart.current = new Set(profile.completedSceneIds);
    const nextProfile = recordRecentRoute(profile, currentRoute.id);
    if (nextProfile.recentRouteIds.join(":") !== profile.recentRouteIds.join(":")) applyProfile(nextProfile);
    trackGameStarted(currentScene.id);
    startRequested.current = true;
    setRoutePanelOpen(false);
    setPhase("intro");
    navigateTo("game");
  };

  const togglePause = () => {
    const paused = phase !== "paused";
    sessionRef.current?.setPaused(paused);
    setPhase(paused ? "paused" : "playing");
  };

  const handleBackNavigation = useCallback(() => {
    if (screen === "game") {
      if (phase === "paused") {
        if (confirmRestart) setConfirmRestart(false);
        return true;
      }
      if (phase === "playing") {
        sessionRef.current?.setPaused(true);
        setPhase("paused");
      }
      return true;
    }

    const target = backScreenByScreen[screen];
    if (!target) return false;
    navigateTo(target, "back");
    return true;
  }, [confirmRestart, navigateTo, phase, screen, setPhase]);

  useEffect(() => {
    if (!isTauri()) return;
    const nativeWindow = window as NativeBackWindow;
    const previousNativeBackHandler = nativeWindow.__PALCRAFT_HANDLE_NATIVE_BACK__;
    const touchBackEnabled = screen === "game" || Boolean(backScreenByScreen[screen]);
    let gestureStart: GesturePoint | null = null;

    nativeWindow.__PALCRAFT_HANDLE_NATIVE_BACK__ = handleBackNavigation;

    const onTouchStart = (event: TouchEvent) => {
      if (!touchBackEnabled || event.touches.length !== 1) {
        gestureStart = null;
        return;
      }
      const touch = event.touches[0];
      const edgeWidth = Math.min(48, window.innerWidth * 0.12);
      if (touch.clientX > edgeWidth && touch.clientX < window.innerWidth - edgeWidth) {
        gestureStart = null;
        return;
      }
      gestureStart = { x: touch.clientX, y: touch.clientY, time: event.timeStamp };
    };
    const onTouchMove = (event: TouchEvent) => {
      if (!gestureStart || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const current = { x: touch.clientX, y: touch.clientY, time: event.timeStamp };
      if (isHorizontalBackSwipeCandidate(gestureStart, current) && event.cancelable) {
        event.preventDefault();
      }
    };
    const onTouchEnd = (event: TouchEvent) => {
      const start = gestureStart;
      gestureStart = null;
      const touch = event.changedTouches[0];
      if (!start || !touch) return;
      const direction = detectEdgeBackSwipe(
        start,
        { x: touch.clientX, y: touch.clientY, time: event.timeStamp },
        window.innerWidth,
      );
      if (!direction) return;
      if (event.cancelable) event.preventDefault();
      handleBackNavigation();
    };
    const cancelGesture = () => {
      gestureStart = null;
    };

    window.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
    window.addEventListener("touchmove", onTouchMove, { capture: true, passive: false });
    window.addEventListener("touchend", onTouchEnd, { capture: true, passive: false });
    window.addEventListener("touchcancel", cancelGesture, { capture: true, passive: true });

    return () => {
      if (nativeWindow.__PALCRAFT_HANDLE_NATIVE_BACK__ === handleBackNavigation) {
        nativeWindow.__PALCRAFT_HANDLE_NATIVE_BACK__ = previousNativeBackHandler;
      }
      window.removeEventListener("touchstart", onTouchStart, true);
      window.removeEventListener("touchmove", onTouchMove, true);
      window.removeEventListener("touchend", onTouchEnd, true);
      window.removeEventListener("touchcancel", cancelGesture, true);
    };
  }, [handleBackNavigation]);

  const restartFromMap = () => {
    if (sessionRef.current) sessionRef.current.abandonRun();
    else clearRunSave();
    sessionRef.current = null;
    startRequested.current = false;
    setConfirmRestart(false);
    setRoutePanelOpen(false);
    setSelection((current) => ({ ...current, seed: nextSelectionSeed(current.seed) }));
    setSessionEpoch((value) => value + 1);
    setPhase("intro");
    navigateTo("map", "back");
  };

  const advanceToNextMap = () => {
    const index = mainlineScenes.findIndex((scene) => scene.id === currentScene.id);
    const nextScene = mainlineScenes[index + 1];
    if (!nextScene) {
      returnHome();
      return;
    }
    setSelection({ sceneId: nextScene.id, routeId: nextScene.recommendedRouteId, seed: nextSelectionSeed(selection.seed) });
    setSessionEpoch((value) => value + 1);
    startRequested.current = false;
    setPhase("intro");
    navigateTo("map", "back");
  };

  const returnHome = () => {
    sessionRef.current?.saveProgress();
    startRequested.current = false;
    setPhase("intro");
    setSessionEpoch((value) => value + 1);
    setRoutePanelOpen(false);
    navigateTo("home", "back");
  };

  const buyUpgrade = (upgradeId: (typeof upgrades)[number]["id"]) => {
    const definition = upgrades.find((candidate) => candidate.id === upgradeId);
    if (!definition) return;
    const currentLevel = profile.upgrades[upgradeId];
    const cost = upgradeCost(definition, currentLevel);
    if (!isUpgradeUnlocked(definition, profile) || currentLevel >= definition.maxLevel || profile.coins < cost) return;
    applyProfile({
      ...profile,
      coins: profile.coins - cost,
      upgrades: { ...profile.upgrades, [upgradeId]: currentLevel + 1 },
    });
    sessionRef.current?.refreshProfileBenefits();
  };

  const updateSetting = <K extends keyof PlayerSettings,>(setting: K, value: PlayerSettings[K]) => {
    applyProfile({ ...profile, settings: { ...profile.settings, [setting]: value } });
  };

  const updateAnalyticsConsent = (enabled: boolean) => {
    applyProfile({
      ...profile,
      settings: {
        ...profile.settings,
        analyticsEnabled: enabled,
        analyticsConsentAsked: true,
      },
    });
    setAnalyticsConsentOpen(false);
    if (profile.settings.soundEnabled && !isAudioUnlocked()) setAudioPromptOpen(true);
  };

  const updateLanguage = (nextLanguage: Language) => {
    updateSetting("language", nextLanguage);
    if (isTauri()) return;
    const nextUrl = new URL(window.location.href);
    nextUrl.pathname = seoPathForLanguage(nextLanguage);
    window.history.replaceState(window.history.state, "", nextUrl);
  };

  const enableMusic = async () => {
    setAudioUnlockFailed(false);
    if (!profile.settings.soundEnabled) updateSetting("soundEnabled", true);
    const unlocked = await unlockAudio();
    if (unlocked) {
      setAudioPromptOpen(false);
      return;
    }
    setAudioUnlockFailed(true);
  };

  const keepMusicOff = () => {
    updateSetting("soundEnabled", false);
    setAudioPromptOpen(false);
    setAudioUnlockFailed(false);
  };

  const toggleMusic = async () => {
    if (profile.settings.soundEnabled) {
      updateSetting("soundEnabled", false);
      return;
    }
    updateSetting("soundEnabled", true);
    setAudioUnlockFailed(!(await unlockAudio()));
  };

  const openVolumeControl = () => {
    setVolumeOpen((open) => !open);
    if (profile.settings.soundEnabled) void unlockAudio();
  };

  const dismissTutorial = () => {
    applyProfile({ ...profile, tutorial: { ...profile.tutorial, dismissed: true } });
  };

  const dismissStory = () => {
    setStoryOpen(false);
    if (!profile.homeStorySeen) applyProfile({ ...profile, homeStorySeen: true });
  };

  const restartTutorial = () => {
    applyProfile({
      ...profile,
      tutorial: { thrown: false, merged: false, delivered: false, usedSkill: false, dismissed: false },
    });
    clearRunSave();
    const seed = nextSelectionSeed(selection.seed);
    const route = selectRuntimeRoute(grasslandScene, routes, profile, seed);
    setSelection({ sceneId: grasslandScene.id, routeId: route.id, seed });
    setSessionEpoch((value) => value + 1);
    navigateTo("map");
  };

  const resetPlayerData = () => {
    clearRunSave();
    clearAchievementQueue();
    const resetProfile = createDefaultProfile(profile.settings.language);
    applyProfile(resetProfile);
    const seed = freshSelectionSeed();
    const route = selectRuntimeRoute(grasslandScene, routes, resetProfile, seed);
    setSelection({ sceneId: grasslandScene.id, routeId: route.id, seed });
    setSessionEpoch((value) => value + 1);
    setStoryOpen(true);
    navigateTo("home", "back");
  };

  const applyDevProfile = (patch: Partial<typeof profile>) => applyProfile({ ...profile, ...patch });

  const updatePalOutlineWidth = (value: number) => {
    const nextValue = Math.round(normalizePalOutlineWidth(value) * 10) / 10;
    setPalOutlineWidth(nextValue);
    sessionRef.current?.setPalOutlineWidth(nextValue);
    if (!import.meta.env.DEV) return;
    try {
      window.localStorage.setItem(DEV_PAL_OUTLINE_STORAGE_KEY, String(nextValue));
    } catch {
      // The active session still updates if browser storage is unavailable.
    }
  };

  const applyDoubleOrderOverride = (enabled: boolean) => {
    doubleOrderOverrideRef.current = enabled;
    setDoubleOrderOverride(enabled);
    if (screen === "game") sessionRef.current?.setDoubleOrderOverride(enabled);
  };

  const toggleDoubleOrderControl = () => {
    if (doubleOrderControlVisible) {
      applyDoubleOrderOverride(false);
      setDoubleOrderControlVisible(false);
      return;
    }
    setDoubleOrderControlVisible(true);
  };

  const heroPal = currentRoute.tiers[currentRoute.tiers.length - 1];
  const activeRun = reconcileRunSave(loadRunSave(), runtimeContent);
  const activeRunScene = activeRun ? scenes.find((scene) => scene.id === activeRun.sceneId) : undefined;
  const activeRunRoute = activeRun ? routes.find((route) => route.id === activeRun.routeId) : undefined;
  const canContinueActiveRun = Boolean(
    activeRun
    && activeRunScene
    && activeRunRoute
    && activeRunScene.approvedRouteIds.includes(activeRunRoute.id)
    && sceneUnlocks.get(activeRunScene.id)?.unlocked,
  );
  const continuesCurrentRun = Boolean(activeRun && activeRun.sceneId === currentScene.id && activeRun.routeId === currentRoute.id);
  const magnetCooldownTotal = Math.max(1, Math.ceil(magnetCooldownTicks(profile) / 60));
  const updraftCooldownTotal = Math.max(1, Math.ceil(updraftCooldownTicks(profile) / 60));
  const launcherCooldownHeight = `${Math.max(0, Math.min(1, throwCooldownTotal > 0 ? throwCooldown / throwCooldownTotal : 0)) * 100}%`;
  const tutorialHint = !profile.tutorial.thrown
    ? t("按住场地拖动瞄准，松手投掷")
    : !profile.tutorial.merged
      ? t("让两只同阶帕鲁相撞完成合成")
      : t("把目标帕鲁送入订单区，完成所有订单即可通关");
  const guideHeroLines = t("投掷相同帕鲁\n合成更高阶伙伴").split("\n");

  const openExpeditionFromHome = () => {
    if (!activeRun || !activeRunScene || !activeRunRoute || !canContinueActiveRun) {
      navigateTo("map");
      return;
    }
    const resumeSelection = selectionFromRun(activeRun);
    if (!resumeSelection) return;
    unlockedScenesAtStart.current = new Set(
      scenes.filter((scene) => sceneUnlocks.get(scene.id)?.unlocked).map((scene) => scene.id),
    );
    completedScenesAtStart.current = new Set(profile.completedSceneIds);
    const nextProfile = recordRecentRoute(profile, activeRunRoute.id);
    if (nextProfile.recentRouteIds.join(":") !== profile.recentRouteIds.join(":")) applyProfile(nextProfile);
    startRequested.current = true;
    setSelection(resumeSelection);
    setSessionEpoch((value) => value + 1);
    setRoutePanelOpen(false);
    setPhase("intro");
    navigateTo("game");
  };

  return (
    <main
      className={`app-shell app-shell--${screen}`}
      style={sceneStyle}
      data-scene={currentScene.id}
      data-ios-device={runsOnIOS || undefined}
      data-reduced-motion={profile.settings.reducedMotion || undefined}
      data-high-contrast={profile.settings.highContrast || undefined}
    >
      <AmbientStage theme={ambientTheme} />
      {screen === "home" && (
        <section className="mobile-page home-screen">
          <header className="home-status">
            <div className="brand-lockup"><img className="game-icon" src="/assets/branding/game-icon.png" alt={`PalCraft ${getPalName("jetragon", language)}`} /><b>PALCRAFT</b></div>
            <button className="currency-pill" onClick={() => navigateTo("research")} aria-label={t("打开功能台")}>
              <UiIcon name="coin" /><strong>{formatCompactCoins(profile.coins)}</strong>
            </button>
            <button
              className={`round-button audio-button${profile.settings.soundEnabled ? "" : " is-muted"}`}
              onClick={openVolumeControl}
              aria-label={profile.settings.soundEnabled ? t("音乐音量 {percent}%", { percent: Math.round(profile.settings.musicVolume * 100) }) : t("开启音乐")}
              aria-expanded={volumeOpen}
            ><SoundIcon muted={!profile.settings.soundEnabled || profile.settings.musicVolume === 0} /></button>
            <button className="round-button" onClick={() => navigateTo("settings")} aria-label={t("设置")}><UiIcon name="settings" /></button>
          </header>

          {volumeOpen && (
            <aside className="volume-popover" aria-label={t("音乐音量控制")}>
              <div><span>{t("岛屿音乐")}</span><strong>{profile.settings.soundEnabled ? `${Math.round(profile.settings.musicVolume * 100)}%` : t("已关闭")}</strong></div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={Math.round(profile.settings.musicVolume * 100)}
                style={{ "--volume-level": `${profile.settings.musicVolume * 100}%` } as CSSProperties}
                onPointerDown={() => { if (profile.settings.soundEnabled) void unlockAudio(); }}
                onInput={(event) => updateSetting("musicVolume", Number(event.currentTarget.value) / 100)}
                aria-label={t("背景音乐音量")}
                disabled={!profile.settings.soundEnabled}
              />
              <button onClick={() => void toggleMusic()}>{profile.settings.soundEnabled ? t("关闭音乐") : t("开启音乐")}</button>
            </aside>
          )}

          <div className={`home-hero${profile.homeStorySeen ? " home-hero--story-safe-title" : ""}`} aria-labelledby="game-title">
            <div className="hero-sun" />
            <div className="hero-copy">
              <h1
                id="game-title"
                aria-label={`${t("合成")} ${getPalName("jetragon", language)}`}
              >
                {language === "en-US" ? (
                  <>
                    <span className="hero-title-merge">MERGE</span>
                    <span className="hero-title-to">TO</span>
                  </>
                ) : language === "ja-JP" ? (
                  <>
                    <span className="hero-title-ja-merge">合成して</span>
                    <span className="hero-title-ja-aim">目指せ</span>
                  </>
                ) : <span className="hero-title-zh-merge">{t("合成")}</span>}
                <em>{getPalName("jetragon", language)}</em>
              </h1>
              <p>{t("与{pal}并肩远征，探索十片帕鲁生态。", { pal: getPalName("cattiva", language) })}</p>
            </div>
            <img className="hero-pal" src={versionedAssetUrl(`/assets/pals/${heroPal.palId}/portrait.png`, assetRevision)} alt={heroPal.displayName} />
            <div className="hero-island" />
            {profile.homeStorySeen && (
              <aside className="home-story-card" aria-label={t("当前冒险日志")}>
                <span>{t("冒险日志")}</span><strong>{currentScene.displayName}</strong>
                <p>{profile.completedSceneIds.includes(currentScene.id) ? currentScene.campaign.victoryStory : currentScene.campaign.story}</p>
              </aside>
            )}
          </div>

          <div className="home-actions">
            <button className="play-button" onClick={openExpeditionFromHome}>
              <span><small>{canContinueActiveRun ? t("进行中的远征 · {scene}", { scene: activeRunScene?.displayName ?? "" }) : t("当前目的地 · {scene}", { scene: currentScene.displayName })}</small><strong>{canContinueActiveRun ? t("继续游戏") : t("开始远征")}</strong></span>
              <b><UiIcon name="start-merge" /></b>
            </button>
            <nav className="home-menu" aria-label={t("主菜单")}>
              <button onClick={() => navigateTo("archive")}><i><UiIcon name="paldex" /></i><span>{t("帕鲁图鉴")}</span></button>
              <button onClick={() => navigateTo("research")}><i><UiIcon name="feature-station" /></i><span>{t("功能台")}</span></button>
              <button onClick={() => navigateTo("routes")}><i><UiIcon name="merge-path" /></i><span>{t("合成路径")}</span></button>
              <button onClick={() => { markAchievementsViewed(); navigateTo("achievements"); }}><i><AchievementIcon className="achievement-menu-icon" /></i><span>{t("成就")}</span><AchievementMenuBadge count={unreadAchievements} /></button>
              <button onClick={() => navigateTo("guide")}><i><UiIcon name="instructions" /></i><span>{t("玩法说明")}</span></button>
            </nav>
            {import.meta.env.DEV && <button className="dev-entry" onClick={() => navigateTo("dev")}>DEV</button>}
          </div>
          {audioPromptOpen ? (
            <div className="story-overlay audio-consent-overlay" role="dialog" aria-modal="true" aria-labelledby="audio-consent-title">
              <div>
                <img src="/assets/pals/cattiva/portrait.png" alt={getPalName("cattiva", language)} />
                <span>{t("{pal}的远征提议", { pal: getPalName("cattiva", language) })}</span>
                <h2 id="audio-consent-title">{t("带上岛屿的旋律出发吧")}</h2>
                <p>{t("开启音乐与音效，让每次投掷、合成和远征更有气氛。你可以随时使用右上角的音量按钮调整大小或关闭声音。")}</p>
                {audioUnlockFailed && <small className="audio-consent-error">{t("音乐还没响起来，再点一次试试吧。")}</small>}
                <button className="primary-action" onClick={() => void enableMusic()}>{t("开启冒险音乐")}</button>
                <button className="audio-quiet-action" onClick={keepMusicOff}>{t("安静出发")}</button>
              </div>
            </div>
          ) : storyOpen && !profile.homeStorySeen && (
            <div className="story-overlay" role="dialog" aria-modal="true" aria-labelledby="story-title">
              <div><img src="/assets/pals/cattiva/portrait.png" alt={getPalName("cattiva", language)} /><span>{t("训练师冒险日志")}</span><h2 id="story-title">{currentScene.displayName}</h2><p>{currentScene.campaign.story}</p><button className="primary-action" onClick={dismissStory}>{t("继续冒险")}</button></div>
            </div>
          )}
        </section>
      )}

      {screen === "map" && (
        <section className="mobile-page page-surface map-screen">
          <header className="page-header">
            <button className="back-button" onClick={() => navigateTo("home", "back")} aria-label={t("返回主界面")}><UiIcon name="back" /></button>
            <div><h1>{t("选择地图")}</h1><span>EXPEDITION MAP</span></div>
            <div className="page-counter">{mainlineScenes.filter((scene) => sceneUnlocks.get(scene.id)?.unlocked).length}<small> / {mainlineScenes.length}</small></div>
          </header>

          <div className="selected-biome" style={{ "--biome-sky": currentScene.palette.sky, "--biome-ground": currentScene.palette.ground } as CSSProperties}>
            <div><span>{modifierLabel(currentScene)}</span><h2>{currentScene.displayName}</h2><p>{currentScene.subtitle}</p></div>
            <b>{currentScene.id.slice(0, 2).toUpperCase()}</b>
          </div>

          <div className="scene-grid" aria-label={t("地图列表")}>
            {scenes.map((scene) => {
              const unlock = sceneUnlocks.get(scene.id) ?? sceneUnlockProgress(scene, profile, runtimeRouteIds);
              const sceneIndex = mainlineScenes.findIndex((candidate) => candidate.id === scene.id);
              const unlockLabel = scene.campaign.kind === "dlc"
                ? t("DLC 敬请期待")
                : sceneIndex > 0 ? t("通关 {scene}", { scene: mainlineScenes[sceneIndex - 1].displayName }) : t("已开放");
              return (
                <button
                  key={scene.id}
                  className={`${scene.id === currentScene.id ? "is-selected" : ""}${unlock.unlocked ? "" : " is-locked"}`}
                  style={{ "--biome-sky": scene.palette.sky, "--biome-ground": scene.palette.ground, "--biome-accent": scene.palette.accent } as CSSProperties}
                  onClick={() => chooseScene(scene)}
                  disabled={!unlock.unlocked}
                  aria-label={unlock.unlocked ? t("选择{scene}", { scene: scene.displayName }) : t("{scene}尚未开放：{reason}", { scene: scene.displayName, reason: unlockLabel })}
                >
                  <i><span /></i>
                  <strong>{scene.displayName}</strong>
                  <small>{unlock.unlocked ? scene.subtitle : unlockLabel}</small>
                  {!unlock.unlocked && <em><UiIcon name="map-locked" /></em>}
                </button>
              );
            })}
          </div>

          <button className="sticky-launch" onClick={start}><span>{continuesCurrentRun ? t("恢复") : t("进入")} {currentScene.displayName}</span><b><UiIcon name="start-merge" />{continuesCurrentRun ? t("继续游戏") : t("开始合成")}</b></button>
        </section>
      )}

      {screen === "research" && (
        <section className="mobile-page page-surface scroll-page research-screen">
          <header className="page-header">
            <button className="back-button" onClick={() => navigateTo("home", "back")} aria-label={t("返回主界面")}><UiIcon name="back" /></button>
            <div><h1>{t("功能台")}</h1><span>PAL WORKBENCH</span></div>
            <div className="page-counter page-counter--icon"><UiIcon name="feature-station" /></div>
          </header>
          <div className="research-ledger">
            <div><UiIcon name="coin" /><small>{t("调查金币")}</small><strong>{profile.coins}</strong></div>
            <div><UiIcon name="order-complete" /><small>{t("完成订单")}</small><strong>{profile.ordersCompleted}</strong></div>
            <div><UiIcon name="route-complete" /><small>{t("完成路线")}</small><strong>{profile.routesCompleted.length}</strong></div>
          </div>
          <p className="page-intro"></p>
          <div className="upgrade-list">
            {upgrades.map((upgrade) => {
              const localizedUpgrade = localizeUpgrade(upgrade, language);
              const level = profile.upgrades[upgrade.id];
              const unlocked = isUpgradeUnlocked(upgrade, profile);
              const maxed = level >= upgrade.maxLevel;
              const cost = upgradeCost(upgrade, level);
              const currentEffect = upgradeEffectDescription(upgrade.id, level, language);
              const nextEffect = maxed ? null : upgradeEffectDescription(upgrade.id, level + 1, language);
              return (
                <article className={`upgrade-row${unlocked ? "" : " is-locked"}`} key={upgrade.id}>
                  <div className="upgrade-icon"><UiIcon name={{
                    "field-capacitor": "skill-shockwave",
                    "trade-ledger": "order-complete",
                    "signal-lens": "next-pal",
                    "magnet-coil": "skill-magnet",
                    "shake-amplifier": "skill-shockwave",
                    "launcher-cooler": "launcher",
                  }[upgrade.id]} /></div>
                  <div>
                    <span>{localizedUpgrade.eyebrow}</span><h3>{localizedUpgrade.name}</h3><p>{localizedUpgrade.description}</p>
                    <div className="upgrade-effects">{unlocked
                      ? <><small>{t("当前：{effect}", { effect: currentEffect })}</small><small>{nextEffect ? t("下一级：{effect}", { effect: nextEffect }) : t("已达最高效果")}</small></>
                      : <small className="upgrade-lock-requirement">{upgradeUnlockDescription(upgrade, language)}</small>}
                    </div>
                    <div className="level-pips" aria-label={t("{level} / {max} 级", { level, max: upgrade.maxLevel })}>
                      {Array.from({ length: upgrade.maxLevel }, (_, pip) => <i className={pip < level ? "is-filled" : ""} key={pip} />)}
                    </div>
                  </div>
                  <button onClick={() => buyUpgrade(upgrade.id)} disabled={!unlocked || maxed || profile.coins < cost}><UiIcon name="skill-upgrade" />{!unlocked ? t("未解锁") : maxed ? t("已满级") : `${cost}`}</button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {screen === "archive" && (
        <section className="mobile-page page-surface scroll-page">
          <header className="page-header">
            <button className="back-button" onClick={() => navigateTo("home", "back")} aria-label={t("返回主界面")}><UiIcon name="back" /></button>
            <div><h1>{t("帕鲁图鉴")}</h1><span>PAL ARCHIVE</span></div>
            <div className="page-counter">{profile.discoveredPalIds.length}<small> / {palCatalog.length}</small></div>
          </header>
          <div className="archive-progress" aria-label={t("已收录 {count} / {total}", { count: profile.discoveredPalIds.length, total: palCatalog.length })}>
            <span><i style={{ transform: `scaleX(${profile.discoveredPalIds.length / palCatalog.length})` }} /></span>
            <small>{t("在合成场发现帕鲁，点亮完整生态图鉴。")}</small>
          </div>
          <ol className="archive-grid">
            {palCatalog.map((pal) => {
              const discovered = discoveredPalIds.has(pal.id);
              const routeNames = archiveRoutesByPalId.get(pal.id) ?? [];
              return (
                <li className={discovered ? "is-discovered" : "is-unknown"} key={pal.id}>
                  <span>NO.{getPalDexNumber(pal.id) ?? "---"}</span>
                  <div className="archive-portrait" style={{ "--pal-color": pal.color, "--pal-accent": pal.accent } as CSSProperties}>
                    <img src={discovered ? versionedAssetUrl(`/assets/pals/${pal.id}/portrait.png`, assetRevision) : "/assets/ui/unknown-pal.svg"} alt={discovered ? pal.displayName : t("未知帕鲁")} loading="lazy" />
                  </div>
                  <h3 className={discovered ? tierRarityClass(pal.tier) : undefined}>{discovered ? pal.displayName : t("未知帕鲁")}</h3>
                  <p>{discovered ? routeNames[0] ?? pal.epithet : t("继续探索")}</p>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {screen === "achievements" && (
        <AchievementPage profile={profile} language={language} onBack={() => navigateTo("home", "back")} />
      )}

      {screen === "routes" && (
        <section className="mobile-page page-surface scroll-page">
          <header className="page-header">
            <button className="back-button" onClick={() => navigateTo("home", "back")} aria-label={t("返回主界面")}><UiIcon name="back" /></button>
            <div><h1>{t("合成路径")}</h1><span>MERGE ARCHIVE</span></div>
            <div className="page-counter">{routes.filter((route) => route.tiers.some((tier) => discoveredPalIds.has(tier.palId))).length}<small> / {routes.length}</small></div>
          </header>
          <p className="page-intro">{t("每条路线只显示你已经发现的帕鲁，继续合成可逐步点亮完整路径。")}</p>
          <div className="route-archive-list">
            {routes.map((route) => {
              const foundCount = route.tiers.filter((tier) => discoveredPalIds.has(tier.palId)).length;
              return (
                <article key={route.id}>
                  <div className="section-heading"><div><span>{route.difficulty.toUpperCase()}</span><h2>{route.displayName}</h2></div><small>{foundCount}/{route.tiers.length}</small></div>
                  <ol
                    aria-label={t("{route}，已发现 {count} / {total}", { route: route.displayName, count: foundCount, total: route.tiers.length })}
                    style={{ "--route-tier-count": route.tiers.length } as CSSProperties}
                  >
                    {route.tiers.map((tier, index) => (
                      <li className={discoveredPalIds.has(tier.palId) ? "is-found" : ""} key={`${route.id}:${tier.palId}`}>
                        <PalPortrait tier={tier} revision={assetRevision} size="small" unknown={!discoveredPalIds.has(tier.palId)} unknownLabel={t("未知帕鲁")} />
                        <small className={discoveredPalIds.has(tier.palId) ? tierRarityClass(tier.tier) : undefined}>{discoveredPalIds.has(tier.palId) ? tier.displayName : "???"}</small>
                        {index < route.tiers.length - 1 && <i>›</i>}
                      </li>
                    ))}
                  </ol>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {screen === "guide" && (
        <section className="mobile-page page-surface scroll-page">
          <header className="page-header">
            <button className="back-button" onClick={() => navigateTo("home", "back")} aria-label={t("返回主界面")}><UiIcon name="back" /></button>
            <div><h1>{t("玩法说明")}</h1><span>HOW TO PLAY</span></div>
            <div className="page-counter">?</div>
          </header>
          <div className="guide-hero"><PalPortrait tier={currentRoute.tiers[0]} revision={assetRevision} size="large" /><div><h4>{guideHeroLines[0]}<br />{guideHeroLines[1]}</h4></div></div>
          <div className="guide-steps">
            <article><b>01</b><div><h3>{t("瞄准投掷")}</h3><p>{t("发射帕鲁球会召唤对应帕鲁进入场地。")}</p></div></article>
            <article><b>02</b><div><h3>{t("碰撞合成")}</h3><p>{t("同等级帕鲁碰撞接触后，会合成下一阶帕鲁。")}</p></div></article>
            <article><b>03</b><div><h3>{t("完成订单")}</h3><p>{t("把目标帕鲁送入顶部终端，完成本局所有订单即可通关。")}</p></div></article>
            <article><b>04</b><div><h3>{t("训练师技能")}</h3><p>{t("使用强力的训练师技能帮助合成高级帕鲁，冷却结束后即可再次使用。")}</p></div></article>
            <article><b>05</b><div><h3>{t("升级技能")}</h3><p>{t("完成订单以及合成传说、神话品质的帕鲁会获得金币。前往功能台升级技能与发射台。")}</p></div></article>
          </div>
        </section>
      )}

      {screen === "settings" && (
        <section className="mobile-page page-surface scroll-page">
          <header className="page-header">
            <button className="back-button" onClick={() => navigateTo("home", "back")} aria-label={t("返回主界面")}><UiIcon name="back" /></button>
            <div><h1>{t("设置")}</h1><span>PREFERENCES</span></div>
            <div className="page-counter page-counter--icon"><UiIcon name="settings" /></div>
          </header>
          <p className="page-intro">{t("反馈与辅助设置会立即生效，并保存在本机。")}</p>
          <div className="settings-content">
            <div className="language-setting">
              <span><strong>{t("游戏语言")}</strong><small>{t("选择界面与帕鲁名称使用的语言")}</small></span>
              <div className="language-options" role="radiogroup" aria-label={t("游戏语言")}>
                {languageOptions.map((option) => (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={language === option.id}
                    className={language === option.id ? "is-selected" : ""}
                    key={option.id}
                    onClick={() => updateLanguage(option.id)}
                  ><b>{option.shortLabel}</b><small>{option.nativeLabel}</small></button>
                ))}
              </div>
            </div>
            {([
              ["soundEnabled", t("音乐与音效"), t("背景音乐、投掷、合成、订单与完成提示音")],
              ["hapticsEnabled", t("触觉反馈"), t("支持设备上的短促震动反馈")],
              ["reducedMotion", t("减少动态效果"), t("关闭非必要的循环动画")],
              ["highContrast", t("高对比模式"), t("强化文字和交互控件对比度")],
              ["analyticsEnabled", t("匿名使用数据"), t("帮助我们了解新增设备、来源渠道与游戏启动")],
              ["developerHud", t("开发诊断 HUD"), t("显示性能与物理诊断数据")],
            ] as const).map(([key, label, description]) => (
              <label className="setting-row" key={key}>
                <span><strong>{label}</strong><small>{description}</small></span>
                <input
                  type="checkbox"
                  checked={profile.settings[key]}
                  onChange={(event) => {
                    if (key === "analyticsEnabled") updateAnalyticsConsent(event.target.checked);
                    else updateSetting(key, event.target.checked);
                    if (key === "soundEnabled" && event.target.checked) void unlockAudio();
                  }}
                />
                <i aria-hidden="true" />
              </label>
            ))}
            <div className="tutorial-reset"><span><strong>{t("新手引导")}</strong><small>{t("重新显示局内操作提示")}</small></span><button onClick={restartTutorial}>{t("重新开始")}</button></div>
          </div>
          <nav className="settings-legal" aria-label={t("关于与法律")}>
            <div className="settings-legal__heading">
              <span>ABOUT &amp; LEGAL</span>
              <h2>{t("关于与法律")}</h2>
            </div>
            <button type="button" onClick={() => navigateTo("privacy")}>
              <span><strong>{t("隐私政策")}</strong><small>{t("匿名统计默认关闭，可随时撤回")}</small></span>
              <b aria-hidden="true">›</b>
            </button>
            <button type="button" onClick={() => navigateTo("terms")}>
              <span><strong>{t("服务条款")}</strong><small>{t("仅限非商业教育示范")}</small></span>
              <b aria-hidden="true">›</b>
            </button>
            <button type="button" onClick={() => navigateTo("copyright")}>
              <span><strong>{t("版权与来源")}</strong><small>{t("查看素材归属与非官方声明")}</small></span>
              <b aria-hidden="true">›</b>
            </button>
            <div className="settings-version">
              <span>{t("应用版本")}</span>
              <strong>v{APP_VERSION}</strong>
            </div>
          </nav>
        </section>
      )}

      {(screen === "privacy" || screen === "terms" || screen === "copyright") && (
        <LegalPage
          page={screen}
          language={language}
          onBack={() => navigateTo("settings", "back")}
          onNavigate={(page) => navigateTo(page)}
        />
      )}

      {screen === "dev" && import.meta.env.DEV && (
        <section className="mobile-page page-surface scroll-page">
          <header className="page-header">
            <button className="back-button" onClick={() => navigateTo("home", "back")} aria-label="返回主界面"><UiIcon name="back" /></button>
            <div><h1>DEV 工具</h1><span>DEVELOPMENT</span></div>
            <div className="page-counter">DEV</div>
          </header>
          <p className="page-intro">这些操作只在 Vite DEV 环境中显示，并会立即写入本机玩家数据.</p>
          <div className="dev-tuning-card">
            <div className="dev-tuning-heading">
              <span><small>PAL SHADER</small><strong>帕鲁轮廓扩展</strong></span>
              <output>{palOutlineWidth.toFixed(1)} px</output>
            </div>
            <input
              type="range"
              min="0"
              max={MAX_PAL_OUTLINE_WIDTH}
              step="0.1"
              value={palOutlineWidth}
              aria-label="帕鲁着色器轮廓扩展大小"
              onChange={(event) => updatePalOutlineWidth(Number(event.currentTarget.value))}
            />
            <div className="dev-outline-presets" aria-label="轮廓扩展预设">
              {[0, DEFAULT_PAL_OUTLINE_WIDTH, 1, 3].map((width) => (
                <button
                  type="button"
                  className={palOutlineWidth === width ? "is-selected" : ""}
                  key={width}
                  onClick={() => updatePalOutlineWidth(width)}
                >{width.toFixed(1)}</button>
              ))}
            </div>
            <small className="dev-tuning-note">单位是源贴图像素；0 会关闭奶油色轮廓。数值会保存在当前浏览器。</small>
          </div>
          <div className="dev-actions">
            <button className="dev-subpage-entry" onClick={() => navigateTo("dev-achievements")}><span><strong>成就系统控制</strong><small>逐项激活、关闭并测试解锁提醒</small></span><b>›</b></button>
            <button onClick={resetPlayerData}>一键清空玩家数据</button>
            <button onClick={() => applyDevProfile({ discoveredPalIds: palCatalog.map((pal) => pal.id) })}>一键解锁全图鉴</button>
            <button onClick={() => applyDevProfile({ completedSceneIds: scenes.map((scene) => scene.id) })}>一键解锁全地图</button>
            <button onClick={() => applyDevProfile({ coins: 99_999_999 })}>金币设为 99999999</button>
            <button onClick={() => applyDevProfile({
              completedSceneIds: [...new Set([...profile.completedSceneIds, "wind-island", "bamboo-valley"])],
              upgrades: Object.fromEntries(upgrades.map((upgrade) => [upgrade.id, upgrade.maxLevel])) as typeof profile.upgrades,
            })}>一键解锁全技能</button>
            <button
              aria-pressed={profile.settings.showSpawnPool}
              onClick={() => updateSetting("showSpawnPool", !profile.settings.showSpawnPool)}
            >{profile.settings.showSpawnPool ? "隐藏" : "显示"}本局帕鲁生成概率</button>
            <button
              aria-pressed={doubleOrderControlVisible}
              onClick={toggleDoubleOrderControl}
            >{doubleOrderControlVisible ? "隐藏" : "显示"}双倍订单控制浮窗</button>
            <button
              aria-pressed={palOutlineControlVisible}
              onClick={() => setPalOutlineControlVisible((visible) => !visible)}
            >{palOutlineControlVisible ? "隐藏" : "显示"}局内轮廓调节浮窗</button>
          </div>
        </section>
      )}

      {screen === "dev-achievements" && import.meta.env.DEV && (
        <AchievementDevPage
          profile={profile}
          language={language}
          onBack={() => navigateTo("dev", "back")}
          onSetUnlocked={setAchievementUnlocked}
          onSetAllUnlocked={setAllAchievementsUnlocked}
        />
      )}

      {screen === "game" && (
        <section className="game-screen" aria-label={t("{scene}合成场", { scene: currentScene.displayName })}>
          <div className="game-frame">
            <GameBoard
              key={`${currentScene.id}:${currentRoute.id}:${sessionEpoch}`}
              scene={currentScene}
              route={currentRoute}
              contentVersion={runtimeContent.contentVersion}
              seed={selection.seed}
              language={language}
              palOutlineWidth={palOutlineWidth}
              onSessionReady={handleSessionReady}
            />

            {import.meta.env.DEV && doubleOrderControlVisible && (
              <aside className="dev-double-order-control" aria-label="DEV 双倍订单控制">
                <span><small>DEV ORDER</small><strong>强制双倍订单</strong></span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={doubleOrderOverride}
                  aria-label={doubleOrderOverride ? "关闭强制双倍订单" : "打开强制双倍订单"}
                  onClick={() => applyDoubleOrderOverride(!doubleOrderOverride)}
                ><i aria-hidden="true" /></button>
              </aside>
            )}

            {import.meta.env.DEV && palOutlineControlVisible && (
              <aside
                className={`dev-pal-outline-control${doubleOrderControlVisible ? " is-stacked" : ""}`}
                aria-label="DEV 帕鲁轮廓扩展控制"
              >
                <span><small>PAL SHADER</small><strong>轮廓扩展</strong></span>
                <output>{palOutlineWidth.toFixed(1)} px</output>
                <input
                  type="range"
                  min="0"
                  max={MAX_PAL_OUTLINE_WIDTH}
                  step="0.1"
                  value={palOutlineWidth}
                  aria-label="局内帕鲁着色器轮廓扩展大小"
                  onChange={(event) => updatePalOutlineWidth(Number(event.currentTarget.value))}
                />
              </aside>
            )}

            <header className="game-top-hud">
              <div className="game-coin" title={`${profile.coins} ${t("金币")}`}><UiIcon name="coin" /><strong>{formatCompactCoins(profile.coins)}</strong></div>
              <button
                type="button"
                className={`game-order game-order--${orderTransition}${orders[0]?.doubleReward ? " game-order--double" : ""}${orderRescueAvailable ? " game-order--rescue" : ""}`}
                key={orders[0]?.id ?? orderTransition}
                disabled={phase !== "playing" || !orderRescueAvailable}
                onClick={() => sessionRef.current?.deliverOrder()}
                aria-label={orderRescueAvailable && orders[0] ? t("直接交付场上的{pal}", { pal: orders[0].pal.displayName }) : t("当前订单")}
              >
                {orders[0]?.doubleReward && <em className="double-order-tag">{t("×2 双倍")}</em>}
                <div className="order-main">
                  <span className="order-target-visual"><img className="order-sphere" src={`/assets/spheres/${currentScene.campaign.sphereAsset}.webp`} alt={t("{scene}帕鲁球", { scene: currentScene.displayName })} />{orders[0] ? <PalPortrait tier={orders[0].pal} revision={assetRevision} size="small" /> : <i />}</span>
                  <span className="order-copy">
                    <small>{orders[0] ? t("{rarity}订单", { rarity: tierRarityLabel(orders[0].pal.tier, language) }) : t("当前订单")}</small>
                    <strong className={orders[0] ? tierRarityClass(orders[0].pal.tier) : undefined}>{orders[0]?.pal.displayName ?? (orderTransition === "completing" ? t("交付完成") : orderTransition === "refreshing" && ordersCompletedThisRun >= targetOrders ? t("暂无新订单") : t("刷新中"))}</strong>
                  </span>
                  {orders[0] && <b className="order-reward"><UiIcon name="coin" />+{orders[0].reward}</b>}
                </div>
                <div className="order-progress-copy"><span>{t("订单进度")}</span><strong>{ordersCompletedThisRun} / {targetOrders}</strong></div>
                <i className="order-progress" aria-label={`${t("订单进度")} ${ordersCompletedThisRun} / ${targetOrders}`}><em style={{ transform: `scaleX(${targetOrders > 0 ? ordersCompletedThisRun / targetOrders : 0})` }} /></i>
              </button>
              {orderRescueAvailable && (
                <button
                  type="button"
                  className="order-rescue-hint"
                  onClick={() => sessionRef.current?.deliverOrder()}
                  aria-label={`${t("订单卡住了？")} ${t("点击订单卡片直接交付")}`}
                >
                  <img src="/assets/pals/cattiva/portrait.png" alt="" aria-hidden="true" />
                  <span>
                    <strong>{t("订单卡住了？")}</strong>
                    <small>{t("点击订单卡片直接交付")}</small>
                  </span>
                </button>
              )}
              <button className="game-pause" onClick={togglePause} aria-label={t("暂停")}>Ⅱ</button>
            </header>
            {deliveryFlight && (
              <span
                className="delivery-flight"
                key={deliveryFlight.id}
                style={{
                  "--delivery-start-x": `${deliveryFlight.startXPercent}%`,
                  "--delivery-start-y": `calc(var(--game-top-reserve) + ${deliveryFlight.startYPixels}px)`,
                } as CSSProperties}
                aria-hidden="true"
              >
                <i className="delivery-flight__trail" />
                <i className="delivery-flight__ring" />
                <img src={versionedAssetUrl(`/assets/pals/${deliveryFlight.pal.palId}/portrait.png`, assetRevision)} alt="" />
                {[0, 1, 2, 3].map((spark) => (
                  <i
                    className="delivery-flight__spark"
                    key={spark}
                    style={{ "--delivery-spark-angle": `${spark * 90 + 24}deg` } as CSSProperties}
                  />
                ))}
              </span>
            )}
            {coinFlight && (
              <span className="coin-flight" key={coinFlight.id} aria-hidden="true">
                <UiIcon name="coin" />
                <b>+{coinFlight.reward}</b>
              </span>
            )}
            {mergeCoinFlight && (
              <span
                className="coin-flight coin-flight--merge"
                key={mergeCoinFlight.id}
                style={{ "--coin-start-x": `${mergeCoinFlight.startXPercent}%`, "--coin-start-y": `calc(var(--game-top-reserve) + ${mergeCoinFlight.startYPixels}px)` } as CSSProperties}
                aria-hidden="true"
              >
                <UiIcon name="coin" /><b>+{mergeCoinFlight.reward}</b>
              </span>
            )}
            {mergeSticker && (
              <span
                className={`merge-sticker merge-sticker--${mergeSticker.label.toLowerCase()}`}
                key={mergeSticker.id}
                style={{ "--sticker-x": `${mergeSticker.startXPercent}%`, "--sticker-y": `calc(var(--game-top-reserve) + ${mergeSticker.startYPixels}px)` } as CSSProperties}
                role="status"
              ><strong>{mergeSticker.label}</strong></span>
            )}

            {combo > 1 && <div className="combo-badge">{combo} COMBO</div>}

            <button className="route-panel-trigger" onClick={() => setRoutePanelOpen((open) => !open)} aria-expanded={routePanelOpen}>
              <UiIcon name="merge-path" />
            </button>

            {routePanelOpen && (
              <aside className="route-panel" aria-label={t("本局合成路径")}>
                <div><span>{currentRoute.displayName}</span><button onClick={() => setRoutePanelOpen(false)} aria-label={t("关闭合成路径")}>×</button></div>
                <ol>
                  {currentRoute.tiers.map((tier, index) => (
                    <li className={isTierDiscovered(tier, discoveredPalIds) ? "is-found" : ""} key={tier.palId}>
                      <PalPortrait tier={tier} revision={assetRevision} size="small" unknown={!isTierDiscovered(tier, discoveredPalIds)} />
                      {index < currentRoute.tiers.length - 1 && <i>›</i>}
                    </li>
                  ))}
                </ol>
              </aside>
            )}

            <div className="launcher-dock" aria-label={t("发射台与技能")}>
              {magnetUnlocked && (
                <button
                  className="skill-button"
                  onClick={() => sessionRef.current?.useMagnet()}
                  disabled={phase !== "playing" || magnetCooldown > 0}
                  aria-label={magnetCooldown > 0 ? t("同类磁吸冷却剩余 {seconds} 秒", { seconds: magnetCooldown }) : t("使用同类磁吸")}
                >
                  <span className="skill-icon"><UiIcon name="skill-magnet" /></span>
                  <i className="cooldown-shade" style={{ transform: `scaleY(${magnetCooldown / magnetCooldownTotal})` }} />
                </button>
              )}

              <button
                className="launcher-core"
                onClick={() => sessionRef.current?.rerollNext()}
                disabled={phase !== "playing"}
                aria-label={t("切换下一个弹射目标，消耗 {cost} 金币", { cost: rerollCost(profile) })}
              >
                {nextPal && <span className="launcher-preview"><PalPortrait tier={nextPal} revision={assetRevision} size="medium" /><i className="cooldown-shade launcher-cooldown-shade" style={{ "--cooldown-height": launcherCooldownHeight } as CSSProperties} /></span>}
                <span className="launcher-cooldown" style={{ opacity: throwCooldown > 0 ? 1 : 0 }}>{t("冷却 {seconds}s", { seconds: throwCooldown.toFixed(1) })}</span>
                <span className="launcher-reroll-mark" aria-hidden="true"><UiIcon name="next-pal" /></span>
                <small className="launcher-cost" aria-hidden="true"><UiIcon name="coin" />{rerollCost(profile)}</small>
              </button>

              {updraftUnlocked && (
                <button
                  className="skill-button skill-button--updraft"
                  onClick={() => sessionRef.current?.useUpdraft()}
                  disabled={phase !== "playing" || updraftCooldown > 0}
                  aria-label={updraftCooldown > 0 ? t("升空气流冷却剩余 {seconds} 秒", { seconds: updraftCooldown }) : t("使用升空气流")}
                >
                  <span className="skill-icon"><UiIcon name="skill-shockwave" /></span>
                  <strong className="updraft-glyph" aria-hidden="true">↑</strong>
                  <i className="cooldown-shade" style={{ transform: `scaleY(${updraftCooldown / updraftCooldownTotal})` }} />
                </button>
              )}
            </div>

            {phase === "playing" && !tutorialComplete(profile) && !profile.tutorial.dismissed && (
              <div className="tutorial-nudge"><img src="/assets/pals/cattiva/portrait.png" alt={getPalName("cattiva", language)} /><span>{tutorialHint}</span><button onClick={dismissTutorial}>×</button></div>
            )}
            {profile.settings.developerHud && (
              <aside className="debug-panel" aria-label="开发诊断数据">
                <div className="debug-heading"><span>DIAGNOSTICS</span><b>{debug.fps} FPS</b></div>
                <p>{debug.activeBodies} BODIES · {debug.drawCalls} DRAWS · {debug.physicsMs}ms</p>
                <p>{debug.layoutId} · {debug.routeId}</p>
              </aside>
            )}

            {import.meta.env.DEV && profile.settings.showSpawnPool && (
              <aside className="spawn-pool-panel" aria-label="本局可生成帕鲁及概率">
                <strong>本局生成池</strong>
                <ol>{spawnPool.map(({ tier, probability }) => (
                  <li key={tier.palId}><PalPortrait tier={tier} revision={assetRevision} size="small" /><span className={tierRarityClass(tier.tier)}>{tier.displayName}</span><b>{probability.toFixed(probability % 1 === 0 ? 0 : 1)}%</b></li>
                ))}</ol>
              </aside>
            )}

            {phase === "paused" && (
              <div className="game-overlay pause-overlay">
                <div><span className="eyebrow">{t("远征暂停")}</span><h2>{confirmRestart ? t("返回地图重新挑战？") : currentScene.displayName}</h2><p>{confirmRestart ? t("当前棋盘会被清空，并返回地图重新选择关卡；本局已经获得的金币会保留。") : t("当前棋盘已经保存。返回其他界面时，会保留游戏进度。")}</p>
                  {confirmRestart ? <>
                    <button className="primary-action" onClick={restartFromMap}>{t("返回地图重开")}</button>
                    <button className="secondary-action" onClick={() => setConfirmRestart(false)}>{t("取消")}</button>
                  </> : <>
                    <button className="primary-action" onClick={togglePause}>{t("继续游戏")}</button>
                    <button className="secondary-action" onClick={() => setConfirmRestart(true)}>{t("重新挑战")}</button>
                    <button className="secondary-action" onClick={returnHome}>{t("返回主界面")}</button>
                  </>}
                </div>
              </div>
            )}

            {phase === "celebrating" && (
              <div className="victory-celebration" role="status" aria-label={t("远征胜利")}>
                <div className="victory-rays" /><img src={versionedAssetUrl(`/assets/pals/${heroPal.palId}/portrait.png`, assetRevision)} alt={heroPal.displayName} /><span>{t("远征胜利")}</span><strong>VICTORY!</strong>
              </div>
            )}

            {phase === "completed" && (
              <div className="game-overlay complete-overlay">
                <div className="completion-intro">
                  <PalPortrait tier={heroPal} revision={assetRevision} size="large" />
                  <h2>{t("远征完成")}</h2>
                  <span className="eyebrow">{currentScene.displayName}</span>
                  <p>{currentScene.campaign.victoryStory}</p>
                </div>
                {newlyUnlockedScenes.length > 0 && <div className="field-access-unlocked"><span>{t("新地图开放")}</span><strong>{newlyUnlockedScenes.map((scene) => scene.displayName).join(" · ")}</strong></div>}
                {newlyUnlockedSkills.length > 0 && <div className="field-access-unlocked"><span>{t("新技能解锁")}</span><strong>{newlyUnlockedSkills.map((skill) => t(skill.displayName)).join(" · ")}</strong></div>}
                <section className="run-summary" aria-label={t("本局总结")}>
                  <div className="run-summary-stat"><UiIcon name="order-complete" /><span>{t("完成订单")}<strong>{completionSummary.ordersCompleted}</strong></span></div><div className="run-summary-stat"><UiIcon name="coin" /><span>{t("获得金币")}<strong>{completionSummary.coinsEarned}</strong></span></div>
                  <ul>{currentRoute.tiers.map((tier) => {
                    const count = completionSummary.mergeCounts[tier.palId] ?? 0;
                    return count > 0 ? <li key={tier.palId}><PalPortrait tier={tier} revision={assetRevision} size="small" /><span className={tierRarityClass(tier.tier)}>{tier.displayName}</span><b>×{count}</b></li> : null;
                  })}</ul>
                </section>
                <div className="completion-actions"><button className="primary-action" onClick={advanceToNextMap}>{currentScene.id === mainlineScenes[mainlineScenes.length - 1]?.id ? t("返回主界面") : t("进行下一个地图")}</button></div>
              </div>
            )}
          </div>
        </section>
      )}

      {activeAchievement && (
        <div className="achievement-toast-host">
          <AchievementToast
            key={activeAchievement.id}
            definition={activeAchievement}
            language={language}
            onDismiss={dismissAchievement}
          />
        </div>
      )}

      {analyticsConsentOpen && (
        <div className="story-overlay analytics-consent-overlay" role="dialog" aria-modal="true" aria-labelledby="analytics-consent-title">
          <div>
            <img src="/assets/pals/cattiva/portrait.png" alt={getPalName("cattiva", language)} />
            <span>{t("可选的匿名统计")}</span>
            <h2 id="analytics-consent-title">{t("是否分享匿名使用数据？")}</h2>
            <p>{t("开启后会向 GameAnalytics 发送随机匿名标识、粗略国家或地区、浏览器与设备基础信息，以及会话、首次统计启动、游戏开始、版本、语言和来源渠道。这些数据只用于制作聚合看板，了解用户规模、地区分布、渠道效果并规划后续宣发；不会用于个人广告定向，也不会发送存档、完整网址、搜索词或广告标识符。")}</p>
            <button className="primary-action" onClick={() => updateAnalyticsConsent(true)}>{t("同意并开启")}</button>
            <button className="audio-quiet-action" onClick={() => updateAnalyticsConsent(false)}>{t("暂不开启")}</button>
            <a className="analytics-privacy-link" href={language === "zh-CN" ? "/privacy/" : `/${language === "en-US" ? "en" : "ja"}/privacy/`} target="_blank" rel="noreferrer">{t("查看隐私政策")}</a>
          </div>
        </div>
      )}
    </main>
  );
}

export default App;
