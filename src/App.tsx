import { useCallback, useMemo, useRef, useState, type CSSProperties } from "react";
import { indexRouteNamesByPalId, isTierDiscovered, resolveRouteBestTier } from "./content/archive";
import type { RuntimeContent } from "./content/runtimeContent";
import { nextSelectionSeed, recordRecentRoute, selectRuntimeRoute } from "./content/routeSelection";
import {
  magnetCooldownTicks,
  researchRank,
  rerollCost,
  sceneUnlockLabel,
  sceneUnlockProgress,
  shakeCooldownTicks,
  upgradeCost,
  upgrades,
} from "./content/progression";
import type { MergeRoute, PalTier, SceneDefinition } from "./content/schemas";
import { GameBoard } from "./game/GameBoard";
import type { GameSession } from "./game/GameSession";
import { tutorialComplete, type PlayerSettings } from "./persistence/profile";
import { reconcileRunSave } from "./persistence/runCompatibility";
import { loadRunSave, saveRun } from "./persistence/runSave";
import { useGameStore } from "./state/gameStore";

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
  const selectedScene = content.scenes.find((scene) => scene.id === compatibleRun?.sceneId) ?? fallbackScene;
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

function PalPortrait({ tier, size = "medium" }: { tier: PalTier; size?: "small" | "medium" | "large" }) {
  return (
    <span
      className={`pal-portrait pal-portrait--${size}`}
      style={{ "--pal-color": tier.color, "--pal-accent": tier.accent } as CSSProperties}
    >
      <img src={`/assets/pals/${tier.palId}/portrait.png`} alt={tier.displayName} />
    </span>
  );
}

type AppScreen = "home" | "map" | "research" | "archive" | "guide" | "settings" | "game";

function App({ runtimeContent }: { runtimeContent: RuntimeContent }) {
  const routes = runtimeContent.routes;
  const scenes = runtimeContent.scenes;
  const grasslandScene = scenes.find((scene) => scene.unlock.minCompletedRoutes === 0 && scene.unlock.minBestTier === 1) ?? scenes[0];
  const runtimeRouteIds = useMemo(() => new Set(routes.map((route) => route.id)), [routes]);
  const palCatalog = useMemo(() => {
    const byId = new Map<string, PalTier>();
    for (const route of routes) for (const tier of route.tiers) if (!byId.has(tier.palId)) byId.set(tier.palId, tier);
    return [...byId.values()].map((pal) => ({ ...pal, id: pal.palId, gameplay: { rarity: pal.rarity } }));
  }, [routes]);
  const sessionRef = useRef<GameSession | null>(null);
  const unlockedScenesAtStart = useRef<Set<string>>(new Set());
  const [selection, setSelection] = useState(() => initialSelection(useGameStore.getState().profile, runtimeContent));
  const [sessionEpoch, setSessionEpoch] = useState(0);
  const [screen, setScreen] = useState<AppScreen>("home");
  const [routePanelOpen, setRoutePanelOpen] = useState(false);
  const startRequested = useRef(false);
  const phase = useGameStore((state) => state.phase);
  const setPhase = useGameStore((state) => state.setPhase);
  const profile = useGameStore((state) => state.profile);
  const applyProfile = useGameStore((state) => state.applyProfile);
  const nextPal = useGameStore((state) => state.nextPal);
  const orders = useGameStore((state) => state.orders);
  const highestTier = useGameStore((state) => state.highestTier);
  const combo = useGameStore((state) => state.combo);
  const overload = useGameStore((state) => state.overload);
  const magnetCooldown = useGameStore((state) => state.magnetCooldown);
  const shakeCooldown = useGameStore((state) => state.shakeCooldown);
  const debug = useGameStore((state) => state.debug);
  const toast = useGameStore((state) => state.toast);

  const currentScene = scenes.find((scene) => scene.id === selection.sceneId) ?? grasslandScene;
  const availableRoutes = useMemo(() => compatibleRoutes(currentScene, routes), [currentScene, routes]);
  const currentRoute = routes.find((route) => route.id === selection.routeId) ?? availableRoutes[0] ?? routes[0];
  const discoveredPalIds = useMemo(() => new Set(profile.discoveredPalIds), [profile.discoveredPalIds]);
  const archiveRoutesByPalId = useMemo(() => indexRouteNamesByPalId(routes), []);
  const sceneUnlocks = useMemo(
    () => new Map(scenes.map((scene) => [scene.id, sceneUnlockProgress(scene, profile, runtimeRouteIds)])),
    [profile.bestTier, profile.routesCompleted],
  );
  const routeBestTier = resolveRouteBestTier(
    profile.routeBestTiers[currentRoute.id],
    highestTier,
    phase !== "intro",
  );
  const sceneStyle = {
    "--scene-sky": currentScene.palette.sky,
    "--scene-ground": currentScene.palette.ground,
    "--scene-boundary": currentScene.palette.boundary,
    "--scene-accent": currentScene.palette.accent,
  } as CSSProperties;
  const newlyUnlockedScenes = phase === "completed"
    ? scenes.filter((scene) => sceneUnlocks.get(scene.id)?.unlocked && !unlockedScenesAtStart.current.has(scene.id))
    : [];

  const handleSessionReady = useCallback((session: GameSession) => {
    sessionRef.current = session;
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

  const chooseRoute = (route: MergeRoute) => {
    if (phase === "playing" || phase === "paused") return;
    setSelection((current) => ({ ...current, routeId: route.id }));
    setSessionEpoch((value) => value + 1);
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

  const restart = () => {
    sessionRef.current?.restart();
    setPhase("playing");
  };

  const returnToAtlas = () => {
    startRequested.current = false;
    setPhase("intro");
    setSessionEpoch((value) => value + 1);
    setRoutePanelOpen(false);
    setScreen("map");
  };

  const returnHome = () => {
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

  const updateSetting = (setting: keyof PlayerSettings, value: boolean) => {
    applyProfile({ ...profile, settings: { ...profile.settings, [setting]: value } });
  };

  const dismissTutorial = () => {
    applyProfile({ ...profile, tutorial: { ...profile.tutorial, dismissed: true } });
  };

  const restartTutorial = () => {
    applyProfile({
      ...profile,
      tutorial: { thrown: false, merged: false, delivered: false, usedSkill: false, dismissed: false },
    });
  };

  const heroPal = currentRoute.tiers[currentRoute.tiers.length - 1];
  const magnetCooldownTotal = Math.max(1, Math.ceil(magnetCooldownTicks(profile) / 60));
  const shakeCooldownTotal = Math.max(1, Math.ceil(shakeCooldownTicks(profile) / 60));
  const tutorialHint = !profile.tutorial.thrown
    ? "按住场地拖动瞄准，松手投掷"
    : !profile.tutorial.merged
      ? "让两只同阶帕鲁相撞完成合成"
      : !profile.tutorial.delivered
        ? "把订单目标送入顶部任务终端"
        : "点击发射台两侧的技能完成教学";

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
            <div className="brand-lockup"><span className="brand-seal">PC</span><b>PALCRAFT</b></div>
            <button className="currency-pill" onClick={() => setScreen("research")} aria-label="打开功能台">
              <span>◆</span><strong>{profile.coins}</strong>
            </button>
            <button className="round-button" onClick={() => setScreen("settings")} aria-label="设置">⚙</button>
          </header>

          <div className="home-hero" aria-labelledby="game-title">
            <div className="hero-sun" />
            <div className="hero-copy">
              <span>PALWORLD CREATIVE WORKSHOP</span>
              <h1 id="game-title">合成<br /><em>空涡龙</em></h1>
              <p>投掷、碰撞、合成，探索八片帕鲁生态。</p>
            </div>
            <img className="hero-pal" src={`/assets/pals/${heroPal.palId}/portrait.png`} alt={heroPal.displayName} />
            <div className="hero-island" />
          </div>

          <div className="home-actions">
            <button className="play-button" onClick={() => setScreen("map")}>
              <span><small>当前目的地 · {currentScene.displayName}</small><strong>开始远征</strong></span>
              <b>▶</b>
            </button>
            <nav className="home-menu" aria-label="主菜单">
              <button onClick={() => setScreen("map")}><i>⌖</i><span>地图</span></button>
              <button onClick={() => setScreen("research")}><i>⚒</i><span>功能台</span></button>
              <button onClick={() => setScreen("archive")}><i>◉</i><span>帕鲁图鉴</span></button>
              <button onClick={() => setScreen("guide")}><i>?</i><span>玩法说明</span></button>
            </nav>
          </div>
        </section>
      )}

      {screen === "map" && (
        <section className="mobile-page page-surface map-screen">
          <header className="page-header">
            <button className="back-button" onClick={() => setScreen("home")} aria-label="返回主界面">‹</button>
            <div><span>EXPEDITION MAP</span><h1>选择地图</h1></div>
            <div className="page-counter">{scenes.filter((scene) => sceneUnlocks.get(scene.id)?.unlocked).length}<small> / {scenes.length}</small></div>
          </header>

          <div className="selected-biome" style={{ "--biome-sky": currentScene.palette.sky, "--biome-ground": currentScene.palette.ground } as CSSProperties}>
            <div><span>{modifierLabel(currentScene)}</span><h2>{currentScene.displayName}</h2><p>{currentScene.subtitle}</p></div>
            <b>{currentScene.id.slice(0, 2).toUpperCase()}</b>
          </div>

          <div className="scene-grid" aria-label="地图列表">
            {scenes.map((scene) => {
              const unlock = sceneUnlocks.get(scene.id) ?? sceneUnlockProgress(scene, profile, runtimeRouteIds);
              const unlockLabel = sceneUnlockLabel(scene, unlock);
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
                  {!unlock.unlocked && <em>锁</em>}
                </button>
              );
            })}
          </div>

          <section className="route-selector">
            <div className="section-heading"><div><span>MERGE ROUTE</span><h2>本局合成路线</h2></div><small>{currentRoute.tiers.length} 阶</small></div>
            <div className="route-pills">
              {availableRoutes.map((route) => (
                <button key={route.id} className={route.id === currentRoute.id ? "is-selected" : ""} onClick={() => chooseRoute(route)}>
                  {route.displayName}
                </button>
              ))}
            </div>
            <div className="route-preview">
              {currentRoute.tiers.map((tier) => <PalPortrait key={tier.palId} tier={tier} size="small" />)}
            </div>
          </section>

          <button className="sticky-launch" onClick={start}><span>进入 {currentScene.displayName}</span><b>开始合成</b></button>
        </section>
      )}

      {screen === "research" && (
        <section className="mobile-page page-surface scroll-page">
          <header className="page-header">
            <button className="back-button" onClick={() => setScreen("home")} aria-label="返回主界面">‹</button>
            <div><span>PAL WORKBENCH</span><h1>功能台</h1></div>
            <div className="page-counter">R{researchRank(profile)}</div>
          </header>
          <div className="research-ledger">
            <div><small>调查金币</small><strong>{profile.coins}</strong></div>
            <div><small>完成订单</small><strong>{profile.ordersCompleted}</strong></div>
            <div><small>完成路线</small><strong>{profile.routesCompleted.length}</strong></div>
          </div>
          <p className="page-intro">升级会永久改变所有地图中的订单、技能和路线收益。</p>
          <div className="upgrade-list">
            {upgrades.map((upgrade, index) => {
              const level = profile.upgrades[upgrade.id];
              const maxed = level >= upgrade.maxLevel;
              const cost = upgradeCost(upgrade, level);
              return (
                <article className="upgrade-row" key={upgrade.id}>
                  <div className="upgrade-icon">{["▦", "ϟ", "◆", "◈"][index]}</div>
                  <div>
                    <span>{upgrade.eyebrow}</span><h3>{upgrade.name}</h3><p>{upgrade.description}</p>
                    <div className="level-pips" aria-label={`${level} / ${upgrade.maxLevel} 级`}>
                      {Array.from({ length: upgrade.maxLevel }, (_, pip) => <i className={pip < level ? "is-filled" : ""} key={pip} />)}
                    </div>
                  </div>
                  <button onClick={() => buyUpgrade(upgrade.id)} disabled={maxed || profile.coins < cost}>{maxed ? "已满级" : `◆ ${cost}`}</button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {screen === "archive" && (
        <section className="mobile-page page-surface scroll-page">
          <header className="page-header">
            <button className="back-button" onClick={() => setScreen("home")} aria-label="返回主界面">‹</button>
            <div><span>PAL ARCHIVE</span><h1>帕鲁图鉴</h1></div>
            <div className="page-counter">{profile.discoveredPalIds.length}<small> / {palCatalog.length}</small></div>
          </header>
          <div className="archive-progress" aria-label={`已收录 ${profile.discoveredPalIds.length} / ${palCatalog.length}`}>
            <span><i style={{ transform: `scaleX(${profile.discoveredPalIds.length / palCatalog.length})` }} /></span>
            <small>在合成场发现帕鲁，点亮完整生态图鉴。</small>
          </div>
          <ol className="archive-grid">
            {palCatalog.map((pal, index) => {
              const discovered = discoveredPalIds.has(pal.id);
              const routeNames = archiveRoutesByPalId.get(pal.id) ?? [];
              return (
                <li className={discovered ? "is-discovered" : "is-unknown"} key={pal.id}>
                  <span>NO.{String(index + 1).padStart(3, "0")}</span>
                  <div className="archive-portrait" style={{ "--pal-color": pal.color, "--pal-accent": pal.accent } as CSSProperties}>
                    <img src={`/assets/pals/${pal.id}/portrait.png`} alt="" loading="lazy" />
                  </div>
                  <h3>{discovered ? pal.displayName : "未知帕鲁"}</h3>
                  <p>{discovered ? routeNames[0] ?? pal.epithet : "继续探索"}</p>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {screen === "guide" && (
        <section className="mobile-page page-surface scroll-page">
          <header className="page-header">
            <button className="back-button" onClick={() => setScreen("home")} aria-label="返回主界面">‹</button>
            <div><span>HOW TO PLAY</span><h1>玩法说明</h1></div>
            <div className="page-counter">?</div>
          </header>
          <div className="guide-hero"><PalPortrait tier={currentRoute.tiers[0]} size="large" /><div><span>一分钟上手</span><h2>投掷相同帕鲁<br />合成更高阶伙伴</h2></div></div>
          <div className="guide-steps">
            <article><b>01</b><div><h3>瞄准投掷</h3><p>按住棋盘拖动方向，松手后帕鲁球会从发射台进入场地。</p></div></article>
            <article><b>02</b><div><h3>碰撞合成</h3><p>两只同路线、同等级帕鲁稳定接触后，会合成下一阶帕鲁。</p></div></article>
            <article><b>03</b><div><h3>完成订单</h3><p>把目标帕鲁送入顶部终端，赚取金币并解锁更多地图。</p></div></article>
            <article><b>04</b><div><h3>善用技能</h3><p>发射台两侧技能可整理场地；阴影完全消退时即可再次使用。</p></div></article>
          </div>
          <section className="guide-note"><span>地图机制</span><p>海流、摩擦、脉冲与祝福会改变每局节奏。进入地图前可查看当前环境效果。</p></section>
        </section>
      )}

      {screen === "settings" && (
        <section className="mobile-page page-surface scroll-page">
          <header className="page-header">
            <button className="back-button" onClick={() => setScreen("home")} aria-label="返回主界面">‹</button>
            <div><span>PREFERENCES</span><h1>设置</h1></div>
            <div className="page-counter">⚙</div>
          </header>
          <p className="page-intro">反馈与辅助设置会立即生效，并保存在本机。</p>
          <div className="settings-content">
            {([
              ["soundEnabled", "合成音效", "投掷、合成、订单与完成提示音"],
              ["hapticsEnabled", "触觉反馈", "支持设备上的短促震动反馈"],
              ["reducedMotion", "减少动态效果", "关闭非必要的循环动画"],
              ["highContrast", "高对比模式", "强化文字和交互控件对比度"],
              ["developerHud", "开发诊断 HUD", "显示性能与物理诊断数据"],
            ] as const).map(([key, label, description]) => (
              <label className="setting-row" key={key}>
                <span><strong>{label}</strong><small>{description}</small></span>
                <input type="checkbox" checked={profile.settings[key]} onChange={(event) => updateSetting(key, event.target.checked)} />
                <i aria-hidden="true" />
              </label>
            ))}
            <div className="tutorial-reset"><span><strong>新手引导</strong><small>重新显示局内操作提示</small></span><button onClick={restartTutorial}>重新开始</button></div>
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

            <header className="game-top-hud">
              <div className="game-coin"><span>◆</span><strong>{profile.coins}</strong></div>
              <div className="game-order">
                {orders[0] ? <PalPortrait tier={orders[0].pal} size="small" /> : <i />}
                <span><small>订单目标</small><strong>{orders[0]?.pal.displayName ?? "接收中"}</strong></span>
                {orders[0] && <b>+{orders[0].reward}</b>}
              </div>
              <button className="game-pause" onClick={togglePause} aria-label="暂停">Ⅱ</button>
            </header>

            <div className="game-overload" aria-label={`终端负载 ${Math.round(overload * 100)}%`}><i style={{ transform: `scaleX(${overload})` }} /></div>
            {combo > 1 && <div className="combo-badge">{combo} COMBO</div>}

            <aside className="next-bubble">
              <span>NEXT</span>
              {nextPal && <PalPortrait tier={nextPal} size="small" />}
              <button onClick={() => sessionRef.current?.rerollNext()} disabled={phase !== "playing"}>↻<small>◆{rerollCost(profile)}</small></button>
            </aside>

            <button className="route-panel-trigger" onClick={() => setRoutePanelOpen((open) => !open)} aria-expanded={routePanelOpen}>
              <span>{routePanelOpen ? "收起路径" : "合成路径"}</span><b>{routeBestTier}/{currentRoute.tiers.length}</b><i>⌃</i>
            </button>

            {routePanelOpen && (
              <aside className="route-panel" aria-label="本局合成路径">
                <div><span>{currentRoute.displayName}</span><button onClick={() => setRoutePanelOpen(false)} aria-label="关闭合成路径">×</button></div>
                <ol>
                  {currentRoute.tiers.map((tier, index) => (
                    <li className={isTierDiscovered(tier, discoveredPalIds) ? "is-found" : ""} key={tier.palId}>
                      <PalPortrait tier={tier} size="small" />
                      <small>T{tier.tier}</small>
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
                <span className="skill-icon">⌁</span><strong>磁吸</strong>
                <i className="cooldown-shade" style={{ transform: `scaleY(${magnetCooldown / magnetCooldownTotal})` }} />
                {magnetCooldown === 0 && <em>READY</em>}
              </button>

              <div className="launcher-core">
                <span>发射台</span>
                {nextPal && <PalPortrait tier={nextPal} size="medium" />}
                <i />
              </div>

              <button
                className="skill-button"
                onClick={() => sessionRef.current?.useShake()}
                disabled={phase !== "playing" || shakeCooldown > 0}
                aria-label={shakeCooldown > 0 ? `场地震荡冷却剩余 ${shakeCooldown} 秒` : "使用场地震荡"}
              >
                <span className="skill-icon">≋</span><strong>震荡</strong>
                <i className="cooldown-shade" style={{ transform: `scaleY(${shakeCooldown / shakeCooldownTotal})` }} />
                {shakeCooldown === 0 && <em>READY</em>}
              </button>
            </div>

            {phase === "playing" && !tutorialComplete(profile) && !profile.tutorial.dismissed && (
              <div className="tutorial-nudge"><span>{tutorialHint}</span><button onClick={dismissTutorial}>×</button></div>
            )}
            {toast && phase === "playing" && <div className="game-toast" key={toast}>{toast}</div>}

            {profile.settings.developerHud && (
              <aside className="debug-panel" aria-label="开发诊断数据">
                <div className="debug-heading"><span>DIAGNOSTICS</span><b>{debug.fps} FPS</b></div>
                <p>{debug.activeBodies} BODIES · {debug.drawCalls} DRAWS · {debug.physicsMs}ms</p>
                <p>{debug.layoutId} · {debug.routeId}</p>
              </aside>
            )}

            {phase === "paused" && (
              <div className="game-overlay pause-overlay">
                <div><span className="eyebrow">远征暂停</span><h2>{currentScene.displayName}</h2><p>当前棋盘已经保存。</p>
                  <button className="primary-action" onClick={togglePause}>继续游戏</button>
                  <button className="secondary-action" onClick={returnToAtlas}>返回地图</button>
                  <button className="text-action" onClick={returnHome}>返回主界面</button>
                </div>
              </div>
            )}

            {phase === "completed" && (
              <div className="game-overlay complete-overlay">
                <PalPortrait tier={heroPal} size="large" />
                <span className="eyebrow">路线完成</span><h2>{currentRoute.displayName}</h2>
                <p>最高阶帕鲁已记录进图鉴。</p>
                {newlyUnlockedScenes.length > 0 && <div className="field-access-unlocked"><span>新地图开放</span><strong>{newlyUnlockedScenes.map((scene) => scene.displayName).join(" · ")}</strong></div>}
                <div className="completion-actions"><button className="primary-action" onClick={restart}>再玩一次</button><button className="secondary-action" onClick={returnToAtlas}>选择地图</button></div>
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}

export default App;
