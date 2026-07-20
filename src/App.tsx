import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { indexRouteNamesByPalId, isTierDiscovered } from "./content/archive";
import { versionedAssetUrl } from "./content/assetCatalog";
import type { RuntimeContent } from "./content/runtimeContent";
import { nextSelectionSeed, recordRecentRoute, selectRuntimeRoute } from "./content/routeSelection";
import {
  magnetCooldownTicks,
  rerollCost,
  sceneUnlockProgress,
  updraftCooldownTicks,
  upgradeCost,
  upgradeEffectDescription,
  upgrades,
} from "./content/progression";
import type { MergeRoute, PalTier, SceneDefinition } from "./content/schemas";
import { GameBoard } from "./game/GameBoard";
import type { GameSession } from "./game/GameSession";
import { formatCompactCoins, spawnWeightsForHighestTier, tierRarityLabel } from "./game/rules";
import { defaultProfile, tutorialComplete, type PlayerSettings } from "./persistence/profile";
import { reconcileRunSave, selectionFromRun } from "./persistence/runCompatibility";
import { clearRunSave, loadRunSave, saveRun } from "./persistence/runSave";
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

function PalPortrait({ tier, revision, size = "medium", unknown = false }: { tier: PalTier; revision: string; size?: "small" | "medium" | "large"; unknown?: boolean }) {
  return (
    <span
      className={`pal-portrait pal-portrait--${size}`}
      style={{ "--pal-color": tier.color, "--pal-accent": tier.accent } as CSSProperties}
    >
      <img src={unknown ? "/assets/ui/unknown-pal.svg" : versionedAssetUrl(`/assets/pals/${tier.palId}/portrait.png`, revision)} alt={unknown ? "未知帕鲁" : tier.displayName} />
    </span>
  );
}

const UI_ASSET_ROOT = "/assets/ui/generated";

const palDexNumbers: Readonly<Record<string, string>> = {
  lamball: "001", cattiva: "002", chikipi: "003", lifmunk: "004", fuack: "005",
  celaray: "075", teafant: "011", vixy: "006", gumoss: "012", pengullet: "017", daedream: "022",
  galeclaw: "049", nitewing: "051", tombat: "052", surfent: "121", dinossom: "084",
  beakon: "096", menasting: "099", chillette: "103", ragnahawk: "104", jormuntide: "108B",
  astegon: "158", frostallion: "200", jetragon: "202", azurobe: "041", moonqueen: "190",
  xenolord: "204",
};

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

type AppScreen = "home" | "map" | "research" | "archive" | "routes" | "guide" | "settings" | "dev" | "game";

const DESKTOP_LAYOUT_WIDTH = 480;
const DESKTOP_LAYOUT_HEIGHT = 844;
const DESKTOP_SCALE_BREAKPOINT = 960;
const MAX_DESKTOP_SCALE = 2;

function useResponsiveViewport() {
  useEffect(() => {
    const root = document.documentElement;
    let animationFrame = 0;

    const syncViewport = () => {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = window.requestAnimationFrame(() => {
        const viewport = window.visualViewport;
        const viewportWidth = viewport?.width ?? window.innerWidth;
        const viewportHeight = viewport?.height ?? window.innerHeight;
        if (viewportWidth <= 0 || viewportHeight <= 0) return;

        const desktopScale = viewportWidth >= DESKTOP_SCALE_BREAKPOINT
          ? Math.min(MAX_DESKTOP_SCALE, viewportWidth / DESKTOP_LAYOUT_WIDTH, viewportHeight / DESKTOP_LAYOUT_HEIGHT)
          : 1;

        root.style.setProperty("--app-viewport-height", `${viewportHeight}px`);
        root.style.setProperty("--app-desktop-scale", desktopScale.toFixed(4));
        root.style.setProperty("--app-desktop-layout-height", `${viewportHeight / desktopScale}px`);
      });
    };

    syncViewport();
    window.addEventListener("resize", syncViewport);
    window.visualViewport?.addEventListener("resize", syncViewport);

    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener("resize", syncViewport);
      window.visualViewport?.removeEventListener("resize", syncViewport);
      root.style.removeProperty("--app-viewport-height");
      root.style.removeProperty("--app-desktop-scale");
      root.style.removeProperty("--app-desktop-layout-height");
    };
  }, []);
}

function App({ runtimeContent }: { runtimeContent: RuntimeContent }) {
  useResponsiveViewport();
  const assetRevision = runtimeContent.contentHash;
  const routes = runtimeContent.routes;
  const scenes = runtimeContent.scenes;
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
  const [selection, setSelection] = useState(() => initialSelection(useGameStore.getState().profile, runtimeContent));
  const [sessionEpoch, setSessionEpoch] = useState(0);
  const [screen, setScreen] = useState<AppScreen>("home");
  const [routePanelOpen, setRoutePanelOpen] = useState(false);
  const [storyOpen, setStoryOpen] = useState(() => !useGameStore.getState().profile.homeStorySeen);
  const [audioPromptOpen, setAudioPromptOpen] = useState(
    () => useGameStore.getState().profile.settings.soundEnabled && !isAudioUnlocked(),
  );
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [audioUnlockFailed, setAudioUnlockFailed] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [doubleOrderControlVisible, setDoubleOrderControlVisible] = useState(false);
  const [doubleOrderOverride, setDoubleOrderOverride] = useState(false);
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
  const toast = useGameStore((state) => state.toast);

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
  const archiveRoutesByPalId = useMemo(() => indexRouteNamesByPalId(routes), []);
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
  const newlyUnlockedScenes = phase === "completed"
    ? mainlineScenes.filter((scene) => sceneUnlocks.get(scene.id)?.unlocked && !unlockedScenesAtStart.current.has(scene.id))
    : [];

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
    setBackgroundMusic(screen === "game" ? "game" : "menu", profile.settings);
  }, [profile.settings.musicVolume, profile.settings.soundEnabled, screen]);

  useEffect(() => () => stopBackgroundMusic(), []);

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
    const nextProfile = recordRecentRoute(profile, currentRoute.id);
    if (nextProfile.recentRouteIds.join(":") !== profile.recentRouteIds.join(":")) applyProfile(nextProfile);
    startRequested.current = true;
    setRoutePanelOpen(false);
    setPhase("intro");
    setScreen("game");
  };

  const togglePause = () => {
    const paused = phase !== "paused";
    sessionRef.current?.setPaused(paused);
    setPhase(paused ? "paused" : "playing");
  };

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
    setScreen("map");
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
    setScreen("map");
  };

  const returnHome = () => {
    sessionRef.current?.saveProgress();
    startRequested.current = false;
    setPhase("intro");
    setSessionEpoch((value) => value + 1);
    setRoutePanelOpen(false);
    setScreen("home");
  };

  const buyUpgrade = (upgradeId: (typeof upgrades)[number]["id"]) => {
    const definition = upgrades.find((candidate) => candidate.id === upgradeId);
    if (!definition) return;
    const currentLevel = profile.upgrades[upgradeId];
    const cost = upgradeCost(definition, currentLevel);
    if (currentLevel >= definition.maxLevel || profile.coins < cost) return;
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
    setScreen("map");
  };

  const resetPlayerData = () => {
    clearRunSave();
    const resetProfile = structuredClone(defaultProfile);
    applyProfile(resetProfile);
    const seed = freshSelectionSeed();
    const route = selectRuntimeRoute(grasslandScene, routes, resetProfile, seed);
    setSelection({ sceneId: grasslandScene.id, routeId: route.id, seed });
    setSessionEpoch((value) => value + 1);
    setStoryOpen(true);
    setScreen("home");
  };

  const applyDevProfile = (patch: Partial<typeof profile>) => applyProfile({ ...profile, ...patch });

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
    ? "按住场地拖动瞄准，松手投掷"
    : !profile.tutorial.merged
      ? "让两只同阶帕鲁相撞完成合成"
      : "把目标帕鲁送入订单区，完成所有订单即可通关";

  const openExpeditionFromHome = () => {
    if (!activeRun || !activeRunScene || !activeRunRoute || !canContinueActiveRun) {
      setScreen("map");
      return;
    }
    const resumeSelection = selectionFromRun(activeRun);
    if (!resumeSelection) return;
    unlockedScenesAtStart.current = new Set(
      scenes.filter((scene) => sceneUnlocks.get(scene.id)?.unlocked).map((scene) => scene.id),
    );
    const nextProfile = recordRecentRoute(profile, activeRunRoute.id);
    if (nextProfile.recentRouteIds.join(":") !== profile.recentRouteIds.join(":")) applyProfile(nextProfile);
    startRequested.current = true;
    setSelection(resumeSelection);
    setSessionEpoch((value) => value + 1);
    setRoutePanelOpen(false);
    setPhase("intro");
    setScreen("game");
  };

  return (
    <main
      className={`app-shell app-shell--${screen}`}
      style={sceneStyle}
      data-scene={currentScene.id}
      data-reduced-motion={profile.settings.reducedMotion || undefined}
      data-high-contrast={profile.settings.highContrast || undefined}
    >
      {screen === "home" && (
        <section className="mobile-page home-screen">
          <header className="home-status">
            <div className="brand-lockup"><img className="game-icon" src="/assets/branding/game-icon.png" alt="Paw Craft 空涡龙" /><b>PAW CRAFT</b></div>
            <button className="currency-pill" onClick={() => setScreen("research")} aria-label="打开功能台">
              <UiIcon name="coin" /><strong>{formatCompactCoins(profile.coins)}</strong>
            </button>
            <button
              className={`round-button audio-button${profile.settings.soundEnabled ? "" : " is-muted"}`}
              onClick={openVolumeControl}
              aria-label={profile.settings.soundEnabled ? `音乐音量 ${Math.round(profile.settings.musicVolume * 100)}%` : "开启音乐"}
              aria-expanded={volumeOpen}
            ><SoundIcon muted={!profile.settings.soundEnabled || profile.settings.musicVolume === 0} /></button>
            <button className="round-button" onClick={() => setScreen("settings")} aria-label="设置"><UiIcon name="settings" /></button>
          </header>

          {volumeOpen && (
            <aside className="volume-popover" aria-label="音乐音量控制">
              <div><span>岛屿音乐</span><strong>{profile.settings.soundEnabled ? `${Math.round(profile.settings.musicVolume * 100)}%` : "已关闭"}</strong></div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={Math.round(profile.settings.musicVolume * 100)}
                style={{ "--volume-level": `${profile.settings.musicVolume * 100}%` } as CSSProperties}
                onPointerDown={() => { if (profile.settings.soundEnabled) void unlockAudio(); }}
                onInput={(event) => updateSetting("musicVolume", Number(event.currentTarget.value) / 100)}
                aria-label="背景音乐音量"
                disabled={!profile.settings.soundEnabled}
              />
              <button onClick={() => void toggleMusic()}>{profile.settings.soundEnabled ? "关闭音乐" : "开启音乐"}</button>
            </aside>
          )}

          <div className="home-hero" aria-labelledby="game-title">
            <div className="hero-sun" />
            <div className="hero-copy">
              <h1 id="game-title">合成<br /><em>空涡龙</em></h1>
              <span>PALWORLD CREATIVE WORKSHOP</span>
              <p>与捣蛋猫并肩远征，探索十片帕鲁生态。</p>
            </div>
            <img className="hero-pal" src={`/assets/pals/${heroPal.palId}/portrait.png`} alt={heroPal.displayName} />
            <div className="hero-island" />
            {profile.homeStorySeen && (
              <aside className="home-story-card" aria-label="当前冒险日志">
                <span>冒险日志</span><strong>{currentScene.displayName}</strong>
                <p>{profile.completedSceneIds.includes(currentScene.id) ? currentScene.campaign.victoryStory : currentScene.campaign.story}</p>
              </aside>
            )}
          </div>

          <div className="home-actions">
            <button className="play-button" onClick={openExpeditionFromHome}>
              <span><small>{canContinueActiveRun ? `进行中的远征 · ${activeRunScene?.displayName}` : `当前目的地 · ${currentScene.displayName}`}</small><strong>{canContinueActiveRun ? "继续游戏" : "开始远征"}</strong></span>
              <b><UiIcon name="start-merge" /></b>
            </button>
            <nav className="home-menu" aria-label="主菜单">
              <button onClick={() => setScreen("archive")}><i><UiIcon name="paldex" /></i><span>帕鲁图鉴</span></button>
              <button onClick={() => setScreen("research")}><i><UiIcon name="feature-station" /></i><span>功能台</span></button>
              <button onClick={() => setScreen("routes")}><i><UiIcon name="merge-path" /></i><span>合成路径</span></button>
              <button onClick={() => setScreen("guide")}><i><UiIcon name="instructions" /></i><span>玩法说明</span></button>
            </nav>
            {import.meta.env.DEV && <button className="dev-entry" onClick={() => setScreen("dev")}>DEV</button>}
          </div>
          {audioPromptOpen ? (
            <div className="story-overlay audio-consent-overlay" role="dialog" aria-modal="true" aria-labelledby="audio-consent-title">
              <div>
                <img src="/assets/pals/cattiva/portrait.png" alt="捣蛋猫" />
                <span>捣蛋猫的远征提议</span>
                <h2 id="audio-consent-title">带上岛屿的旋律出发吧</h2>
                <p>开启音乐与音效，让每次投掷、合成和远征更有气氛。你可以随时使用右上角的音量按钮调整大小或关闭声音。</p>
                {audioUnlockFailed && <small className="audio-consent-error">音乐还没响起来，再点一次试试吧。</small>}
                <button className="primary-action" onClick={() => void enableMusic()}>开启冒险音乐</button>
                <button className="audio-quiet-action" onClick={keepMusicOff}>安静出发</button>
              </div>
            </div>
          ) : storyOpen && !profile.homeStorySeen && (
            <div className="story-overlay" role="dialog" aria-modal="true" aria-labelledby="story-title">
              <div><img src="/assets/pals/cattiva/portrait.png" alt="捣蛋猫" /><span>训练师冒险日志</span><h2 id="story-title">{currentScene.displayName}</h2><p>{currentScene.campaign.story}</p><button className="primary-action" onClick={dismissStory}>继续冒险</button></div>
            </div>
          )}
        </section>
      )}

      {screen === "map" && (
        <section className="mobile-page page-surface map-screen">
          <header className="page-header">
            <button className="back-button" onClick={() => setScreen("home")} aria-label="返回主界面"><UiIcon name="back" /></button>
            <div><h1>选择地图</h1><span>EXPEDITION MAP</span></div>
            <div className="page-counter">{mainlineScenes.filter((scene) => sceneUnlocks.get(scene.id)?.unlocked).length}<small> / {mainlineScenes.length}</small></div>
          </header>

          <div className="selected-biome" style={{ "--biome-sky": currentScene.palette.sky, "--biome-ground": currentScene.palette.ground } as CSSProperties}>
            <div><span>{modifierLabel(currentScene)}</span><h2>{currentScene.displayName}</h2><p>{currentScene.subtitle}</p></div>
            <b>{currentScene.id.slice(0, 2).toUpperCase()}</b>
          </div>

          <div className="scene-grid" aria-label="地图列表">
            {scenes.map((scene) => {
              const unlock = sceneUnlocks.get(scene.id) ?? sceneUnlockProgress(scene, profile, runtimeRouteIds);
              const sceneIndex = mainlineScenes.findIndex((candidate) => candidate.id === scene.id);
              const unlockLabel = scene.campaign.kind === "dlc"
                ? "DLC 敬请期待"
                : sceneIndex > 0 ? `通关 ${mainlineScenes[sceneIndex - 1].displayName}` : "已开放";
              return (
                <button
                  key={scene.id}
                  className={`${scene.id === currentScene.id ? "is-selected" : ""}${unlock.unlocked ? "" : " is-locked"}`}
                  style={{ "--biome-sky": scene.palette.sky, "--biome-ground": scene.palette.ground, "--biome-accent": scene.palette.accent } as CSSProperties}
                  onClick={() => chooseScene(scene)}
                  disabled={!unlock.unlocked}
                  aria-label={unlock.unlocked ? `选择${scene.displayName}` : `${scene.displayName}尚未开放：${unlockLabel}`}
                >
                  <i><span /></i>
                  <strong>{scene.displayName}</strong>
                  <small>{unlock.unlocked ? scene.subtitle : unlockLabel}</small>
                  {!unlock.unlocked && <em><UiIcon name="map-locked" /></em>}
                </button>
              );
            })}
          </div>

          <button className="sticky-launch" onClick={start}><span>{continuesCurrentRun ? "恢复" : "进入"} {currentScene.displayName}</span><b><UiIcon name="start-merge" />{continuesCurrentRun ? "继续游戏" : "开始合成"}</b></button>
        </section>
      )}

      {screen === "research" && (
        <section className="mobile-page page-surface scroll-page research-screen">
          <header className="page-header">
            <button className="back-button" onClick={() => setScreen("home")} aria-label="返回主界面"><UiIcon name="back" /></button>
            <div><h1>功能台</h1><span>PAL WORKBENCH</span></div>
            <div className="page-counter page-counter--icon"><UiIcon name="feature-station" /></div>
          </header>
          <div className="research-ledger">
            <div><UiIcon name="coin" /><small>调查金币</small><strong>{profile.coins}</strong></div>
            <div><UiIcon name="order-complete" /><small>完成订单</small><strong>{profile.ordersCompleted}</strong></div>
            <div><UiIcon name="route-complete" /><small>完成路线</small><strong>{profile.routesCompleted.length}</strong></div>
          </div>
          <p className="page-intro">升级会永久改变所有地图中的订单、技能和路线收益。</p>
          <div className="upgrade-list">
            {upgrades.map((upgrade) => {
              const level = profile.upgrades[upgrade.id];
              const maxed = level >= upgrade.maxLevel;
              const cost = upgradeCost(upgrade, level);
              const currentEffect = upgradeEffectDescription(upgrade.id, level);
              const nextEffect = maxed ? null : upgradeEffectDescription(upgrade.id, level + 1);
              return (
                <article className="upgrade-row" key={upgrade.id}>
                  <div className="upgrade-icon"><UiIcon name={{
                    "field-capacitor": "skill-shockwave",
                    "trade-ledger": "order-complete",
                    "signal-lens": "next-pal",
                    "magnet-coil": "skill-magnet",
                    "shake-amplifier": "skill-shockwave",
                    "launcher-cooler": "launcher",
                  }[upgrade.id]} /></div>
                  <div>
                    <span>{upgrade.eyebrow}</span><h3>{upgrade.name}</h3><p>{upgrade.description}</p>
                    <div className="upgrade-effects"><small>当前：{currentEffect}</small><small>{nextEffect ? `下一级：${nextEffect}` : "已达最高效果"}</small></div>
                    <div className="level-pips" aria-label={`${level} / ${upgrade.maxLevel} 级`}>
                      {Array.from({ length: upgrade.maxLevel }, (_, pip) => <i className={pip < level ? "is-filled" : ""} key={pip} />)}
                    </div>
                  </div>
                  <button onClick={() => buyUpgrade(upgrade.id)} disabled={maxed || profile.coins < cost}><UiIcon name="skill-upgrade" />{maxed ? "已满级" : `${cost}`}</button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {screen === "archive" && (
        <section className="mobile-page page-surface scroll-page">
          <header className="page-header">
            <button className="back-button" onClick={() => setScreen("home")} aria-label="返回主界面"><UiIcon name="back" /></button>
            <div><h1>帕鲁图鉴</h1><span>PAL ARCHIVE</span></div>
            <div className="page-counter">{profile.discoveredPalIds.length}<small> / {palCatalog.length}</small></div>
          </header>
          <div className="archive-progress" aria-label={`已收录 ${profile.discoveredPalIds.length} / ${palCatalog.length}`}>
            <span><i style={{ transform: `scaleX(${profile.discoveredPalIds.length / palCatalog.length})` }} /></span>
            <small>在合成场发现帕鲁，点亮完整生态图鉴。</small>
          </div>
          <ol className="archive-grid">
            {palCatalog.map((pal) => {
              const discovered = discoveredPalIds.has(pal.id);
              const routeNames = archiveRoutesByPalId.get(pal.id) ?? [];
              return (
                <li className={discovered ? "is-discovered" : "is-unknown"} key={pal.id}>
                  <span>NO.{palDexNumbers[pal.id] ?? "---"}</span>
                  <div className="archive-portrait" style={{ "--pal-color": pal.color, "--pal-accent": pal.accent } as CSSProperties}>
                    <img src={discovered ? versionedAssetUrl(`/assets/pals/${pal.id}/portrait.png`, assetRevision) : "/assets/ui/unknown-pal.svg"} alt={discovered ? pal.displayName : "未知帕鲁"} loading="lazy" />
                  </div>
                  <h3 className={discovered ? tierRarityClass(pal.tier) : undefined}>{discovered ? pal.displayName : "未知帕鲁"}</h3>
                  <p>{discovered ? routeNames[0] ?? pal.epithet : "继续探索"}</p>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {screen === "routes" && (
        <section className="mobile-page page-surface scroll-page">
          <header className="page-header">
            <button className="back-button" onClick={() => setScreen("home")} aria-label="返回主界面"><UiIcon name="back" /></button>
            <div><h1>合成路径</h1><span>MERGE ARCHIVE</span></div>
            <div className="page-counter">{routes.filter((route) => route.tiers.some((tier) => discoveredPalIds.has(tier.palId))).length}<small> / {routes.length}</small></div>
          </header>
          <p className="page-intro">每条路线只显示你已经发现的帕鲁，继续合成可逐步点亮完整路径。</p>
          <div className="route-archive-list">
            {routes.map((route) => {
              const foundCount = route.tiers.filter((tier) => discoveredPalIds.has(tier.palId)).length;
              return (
                <article key={route.id}>
                  <div className="section-heading"><div><span>{route.difficulty.toUpperCase()}</span><h2>{route.displayName}</h2></div><small>{foundCount}/{route.tiers.length}</small></div>
                  <ol
                    aria-label={`${route.displayName}，已发现 ${foundCount} / ${route.tiers.length}`}
                    style={{ "--route-tier-count": route.tiers.length } as CSSProperties}
                  >
                    {route.tiers.map((tier, index) => (
                      <li className={discoveredPalIds.has(tier.palId) ? "is-found" : ""} key={`${route.id}:${tier.palId}`}>
                        <PalPortrait tier={tier} revision={assetRevision} size="small" unknown={!discoveredPalIds.has(tier.palId)} />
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
            <button className="back-button" onClick={() => setScreen("home")} aria-label="返回主界面"><UiIcon name="back" /></button>
            <div><h1>玩法说明</h1><span>HOW TO PLAY</span></div>
            <div className="page-counter">?</div>
          </header>
          <div className="guide-hero"><PalPortrait tier={currentRoute.tiers[0]} revision={assetRevision} size="large" /><div><span>一分钟上手</span><h2>投掷相同帕鲁<br />合成更高阶伙伴</h2></div></div>
          <div className="guide-steps">
            <article><b>01</b><div><h3>瞄准投掷</h3><p>按住棋盘拖动方向，松手后帕鲁球会从发射台进入场地。</p></div></article>
            <article><b>02</b><div><h3>碰撞合成</h3><p>两只同路线、同等级帕鲁稳定接触后，会合成下一阶帕鲁。</p></div></article>
            <article><b>03</b><div><h3>完成订单</h3><p>把目标帕鲁送入顶部终端；完成本局所有订单即可通关。</p></div></article>
            <article><b>04</b><div><h3>善用技能</h3><p>发射台两侧技能可整理场地；阴影完全消退时即可再次使用。</p></div></article>
            <article><b>05</b><div><h3>获得金币并升级</h3><p>完成订单以及合成传说、神话品质的帕鲁会获得金币。前往功能台升级技能、收益与发射冷却。</p></div></article>
          </div>
        </section>
      )}

      {screen === "settings" && (
        <section className="mobile-page page-surface scroll-page">
          <header className="page-header">
            <button className="back-button" onClick={() => setScreen("home")} aria-label="返回主界面"><UiIcon name="back" /></button>
            <div><h1>设置</h1><span>PREFERENCES</span></div>
            <div className="page-counter page-counter--icon"><UiIcon name="settings" /></div>
          </header>
          <p className="page-intro">反馈与辅助设置会立即生效，并保存在本机。</p>
          <div className="settings-content">
            {([
              ["soundEnabled", "音乐与音效", "背景音乐、投掷、合成、订单与完成提示音"],
              ["hapticsEnabled", "触觉反馈", "支持设备上的短促震动反馈"],
              ["reducedMotion", "减少动态效果", "关闭非必要的循环动画"],
              ["highContrast", "高对比模式", "强化文字和交互控件对比度"],
              ["developerHud", "开发诊断 HUD", "显示性能与物理诊断数据"],
            ] as const).map(([key, label, description]) => (
              <label className="setting-row" key={key}>
                <span><strong>{label}</strong><small>{description}</small></span>
                <input
                  type="checkbox"
                  checked={profile.settings[key]}
                  onChange={(event) => {
                    updateSetting(key, event.target.checked);
                    if (key === "soundEnabled" && event.target.checked) void unlockAudio();
                  }}
                />
                <i aria-hidden="true" />
              </label>
            ))}
            <div className="tutorial-reset"><span><strong>新手引导</strong><small>重新显示局内操作提示</small></span><button onClick={restartTutorial}>重新开始</button></div>
          </div>
        </section>
      )}

      {screen === "dev" && import.meta.env.DEV && (
        <section className="mobile-page page-surface scroll-page">
          <header className="page-header">
            <button className="back-button" onClick={() => setScreen("home")} aria-label="返回主界面"><UiIcon name="back" /></button>
            <div><h1>DEV 工具</h1><span>DEVELOPMENT</span></div>
            <div className="page-counter">DEV</div>
          </header>
          <p className="page-intro">这些操作只在 Vite DEV 环境中显示，并会立即写入本机玩家数据。</p>
          <div className="dev-actions">
            <button onClick={resetPlayerData}>一键清空玩家数据</button>
            <button onClick={() => applyDevProfile({ discoveredPalIds: palCatalog.map((pal) => pal.id) })}>一键解锁全图鉴</button>
            <button onClick={() => applyDevProfile({ completedSceneIds: scenes.map((scene) => scene.id) })}>一键解锁全地图</button>
            <button onClick={() => applyDevProfile({ coins: 99_999_999 })}>金币设为 99999999</button>
            <button onClick={() => applyDevProfile({ upgrades: Object.fromEntries(upgrades.map((upgrade) => [upgrade.id, upgrade.maxLevel])) as typeof profile.upgrades })}>一键解锁全技能</button>
            <button
              aria-pressed={profile.settings.showSpawnPool}
              onClick={() => updateSetting("showSpawnPool", !profile.settings.showSpawnPool)}
            >{profile.settings.showSpawnPool ? "隐藏" : "显示"}本局帕鲁生成概率</button>
            <button
              aria-pressed={doubleOrderControlVisible}
              onClick={toggleDoubleOrderControl}
            >{doubleOrderControlVisible ? "隐藏" : "显示"}双倍订单控制浮窗</button>
          </div>
        </section>
      )}

      {screen === "game" && (
        <section className="game-screen" aria-label={`${currentScene.displayName}合成场`}>
          <div className="game-frame">
            <GameBoard
              key={`${currentScene.id}:${currentRoute.id}:${sessionEpoch}`}
              scene={currentScene}
              route={currentRoute}
              contentVersion={runtimeContent.contentVersion}
              seed={selection.seed}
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

            <header className="game-top-hud">
              <div className="game-coin" title={`${profile.coins} 金币`}><UiIcon name="coin" /><strong>{formatCompactCoins(profile.coins)}</strong></div>
              <button
                type="button"
                className={`game-order game-order--${orderTransition}${orders[0]?.doubleReward ? " game-order--double" : ""}${orderRescueAvailable ? " game-order--rescue" : ""}`}
                key={orders[0]?.id ?? orderTransition}
                disabled={phase !== "playing" || !orderRescueAvailable}
                onClick={() => sessionRef.current?.deliverOrder()}
                aria-label={orderRescueAvailable && orders[0] ? `直接交付场上的${orders[0].pal.displayName}` : "当前订单"}
              >
                {orders[0]?.doubleReward && <em className="double-order-tag">×2 双倍</em>}
                <div className="order-main">
                  <span className="order-target-visual"><img className="order-sphere" src={`/assets/spheres/${currentScene.campaign.sphereAsset}.webp`} alt={`${currentScene.displayName}帕鲁球`} />{orders[0] ? <PalPortrait tier={orders[0].pal} revision={assetRevision} size="small" /> : <i />}</span>
                  <span className="order-copy">
                    <small>{orders[0] ? orderRescueAvailable ? "目标已就绪 · 点击直接交付" : `${tierRarityLabel(orders[0].pal.tier)}订单` : "当前订单"}</small>
                    <strong className={orders[0] ? tierRarityClass(orders[0].pal.tier) : undefined}>{orders[0]?.pal.displayName ?? (orderTransition === "completing" ? "交付完成" : orderTransition === "refreshing" && ordersCompletedThisRun >= targetOrders ? "暂无新订单" : "刷新中")}</strong>
                  </span>
                  {orders[0] && <b className="order-reward"><UiIcon name="coin" />+{orders[0].reward}</b>}
                </div>
                <div className="order-progress-copy"><span>订单进度</span><strong>{ordersCompletedThisRun} / {targetOrders}</strong></div>
                <i className="order-progress" aria-label={`订单进度 ${ordersCompletedThisRun} / ${targetOrders}`}><em style={{ transform: `scaleX(${targetOrders > 0 ? ordersCompletedThisRun / targetOrders : 0})` }} /></i>
              </button>
              <button className="game-pause" onClick={togglePause} aria-label="暂停">Ⅱ</button>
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
                <img src={versionedAssetUrl(`/assets/pals/${deliveryFlight.pal.palId}/portrait.png`, assetRevision)} alt="" />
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
              <aside className="route-panel" aria-label="本局合成路径">
                <div><span>{currentRoute.displayName}</span><button onClick={() => setRoutePanelOpen(false)} aria-label="关闭合成路径">×</button></div>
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

            <div className="launcher-dock" aria-label="发射台与技能">
              <button
                className="skill-button"
                onClick={() => sessionRef.current?.useMagnet()}
                disabled={phase !== "playing" || magnetCooldown > 0}
                aria-label={magnetCooldown > 0 ? `同类磁吸冷却剩余 ${magnetCooldown} 秒` : "使用同类磁吸"}
              >
                <span className="skill-icon"><UiIcon name="skill-magnet" /></span>
                <i className="cooldown-shade" style={{ transform: `scaleY(${magnetCooldown / magnetCooldownTotal})` }} />
              </button>

              <div className="launcher-core">
                <UiIcon name="launcher" />
                {nextPal && <span className="launcher-preview"><PalPortrait tier={nextPal} revision={assetRevision} size="medium" /><i className="cooldown-shade launcher-cooldown-shade" style={{ "--cooldown-height": launcherCooldownHeight } as CSSProperties} /></span>}
                <span className="launcher-cooldown" style={{ opacity: throwCooldown > 0 ? 1 : 0 }}>冷却 {throwCooldown.toFixed(1)}s</span>
                <button className="launcher-reroll" onClick={() => sessionRef.current?.rerollNext()} disabled={phase !== "playing"} aria-label={`切换下一个弹射目标，消耗 ${rerollCost(profile)} 金币`}>
                  <UiIcon name="next-pal" /><small><UiIcon name="coin" />{rerollCost(profile)}</small>
                </button>
              </div>

              <button
                className="skill-button skill-button--updraft"
                onClick={() => sessionRef.current?.useUpdraft()}
                disabled={phase !== "playing" || updraftCooldown > 0}
                aria-label={updraftCooldown > 0 ? `升空气流冷却剩余 ${updraftCooldown} 秒` : "使用升空气流"}
              >
                <span className="skill-icon"><UiIcon name="skill-shockwave" /></span>
                <strong className="updraft-glyph" aria-hidden="true">↑</strong>
                <i className="cooldown-shade" style={{ transform: `scaleY(${updraftCooldown / updraftCooldownTotal})` }} />
              </button>
            </div>

            {phase === "playing" && !tutorialComplete(profile) && !profile.tutorial.dismissed && (
              <div className="tutorial-nudge"><img src="/assets/pals/cattiva/portrait.png" alt="捣蛋猫" /><span>{tutorialHint}</span><button onClick={dismissTutorial}>×</button></div>
            )}
            {toast && phase === "playing" && <div className="game-toast" key={toast}>{toast}</div>}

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
                <div><span className="eyebrow">远征暂停</span><h2>{confirmRestart ? "返回地图重新挑战？" : currentScene.displayName}</h2><p>{confirmRestart ? "当前棋盘会被清空，并返回地图重新选择关卡；本局已经获得的金币会保留。" : "当前棋盘已经保存。返回其他界面时，会保留游戏进度。"}</p>
                  {confirmRestart ? <>
                    <button className="primary-action" onClick={restartFromMap}>返回地图重开</button>
                    <button className="secondary-action" onClick={() => setConfirmRestart(false)}>取消</button>
                  </> : <>
                    <button className="primary-action" onClick={togglePause}>继续游戏</button>
                    <button className="secondary-action" onClick={() => setConfirmRestart(true)}>重新挑战</button>
                    <button className="secondary-action" onClick={returnHome}>返回主界面</button>
                  </>}
                </div>
              </div>
            )}

            {phase === "celebrating" && (
              <div className="victory-celebration" role="status" aria-label="远征胜利">
                <div className="victory-rays" /><img src={versionedAssetUrl(`/assets/pals/${heroPal.palId}/portrait.png`, assetRevision)} alt={heroPal.displayName} /><span>远征胜利</span><strong>VICTORY!</strong>
              </div>
            )}

            {phase === "completed" && (
              <div className="game-overlay complete-overlay">
                <div className="completion-intro">
                  <PalPortrait tier={heroPal} revision={assetRevision} size="large" />
                  <h2>远征完成</h2>
                  <span className="eyebrow">{currentScene.displayName}</span>
                  <p>{currentScene.campaign.victoryStory}</p>
                </div>
                {newlyUnlockedScenes.length > 0 && <div className="field-access-unlocked"><span>新地图开放</span><strong>{newlyUnlockedScenes.map((scene) => scene.displayName).join(" · ")}</strong></div>}
                <section className="run-summary" aria-label="本局总结">
                  <div className="run-summary-stat"><UiIcon name="order-complete" /><span>完成订单<strong>{completionSummary.ordersCompleted}</strong></span></div><div className="run-summary-stat"><UiIcon name="coin" /><span>获得金币<strong>{completionSummary.coinsEarned}</strong></span></div>
                  <ul>{currentRoute.tiers.map((tier) => {
                    const count = completionSummary.mergeCounts[tier.palId] ?? 0;
                    return count > 0 ? <li key={tier.palId}><PalPortrait tier={tier} revision={assetRevision} size="small" /><span className={tierRarityClass(tier.tier)}>{tier.displayName}</span><b>×{count}</b></li> : null;
                  })}</ul>
                </section>
                <div className="completion-actions"><button className="primary-action" onClick={advanceToNextMap}>{currentScene.id === mainlineScenes[mainlineScenes.length - 1]?.id ? "返回主界面" : "进行下一个地图"}</button></div>
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}

export default App;
