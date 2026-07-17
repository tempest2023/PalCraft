import { useCallback, useMemo, useRef, useState, type CSSProperties } from "react";
import { indexRouteNamesByPalId, isTierDiscovered, resolveRouteBestTier } from "./content/archive";
import type { RuntimeContent } from "./content/runtimeContent";
import { nextSelectionSeed, recordRecentRoute, selectRuntimeRoute } from "./content/routeSelection";
import { researchRank, rerollCost, sceneUnlockLabel, sceneUnlockProgress, upgradeCost, upgrades } from "./content/progression";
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

function PalMark({ tier, compact = false }: { tier: PalTier; compact?: boolean }) {
  return (
    <span
      className={`pal-mark${compact ? " pal-mark--compact" : ""}`}
      style={{ "--pal-color": tier.color, "--pal-accent": tier.accent } as CSSProperties}
      aria-hidden="true"
    >
      <span>{tier.tier}</span>
    </span>
  );
}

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
  const [drawer, setDrawer] = useState<"research" | "archive" | "settings" | null>(null);
  const resumeAfterDrawer = useRef(false);
  const phase = useGameStore((state) => state.phase);
  const setPhase = useGameStore((state) => state.setPhase);
  const profile = useGameStore((state) => state.profile);
  const applyProfile = useGameStore((state) => state.applyProfile);
  const nextPal = useGameStore((state) => state.nextPal);
  const orders = useGameStore((state) => state.orders);
  const highestTier = useGameStore((state) => state.highestTier);
  const entityCount = useGameStore((state) => state.entityCount);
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
    sessionRef.current?.start();
    setPhase("playing");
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
    setPhase("intro");
    setSessionEpoch((value) => value + 1);
  };

  const openDrawer = (nextDrawer: "research" | "archive" | "settings") => {
    resumeAfterDrawer.current = phase === "playing";
    if (phase === "playing") {
      sessionRef.current?.setPaused(true);
      setPhase("paused");
    }
    setDrawer(nextDrawer);
  };

  const closeDrawer = () => {
    setDrawer(null);
    if (resumeAfterDrawer.current) {
      sessionRef.current?.setPaused(false);
      setPhase("playing");
    }
    resumeAfterDrawer.current = false;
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

  return (
    <main
      className="app-shell"
      style={sceneStyle}
      data-scene={currentScene.id}
      data-reduced-motion={profile.settings.reducedMotion || undefined}
      data-high-contrast={profile.settings.highContrast || undefined}
    >
      <header className="topbar">
        <div className="brand-lockup">
          <span className="brand-seal">PC</span>
          <div>
            <p>Pal Research Bureau</p>
            <h1>合成空涡龙</h1>
          </div>
        </div>
        <div className="scene-stamp">
          <span>当前调查区</span>
          <strong>{currentScene.displayName}</strong>
        </div>
        <div className="topbar-actions">
          <button className="text-nav" onClick={() => openDrawer("research")}>研究台 · R{researchRank(profile)}</button>
          <button className="text-nav" onClick={() => openDrawer("archive")}>帕鲁图鉴 · {profile.discoveredPalIds.length}/{palCatalog.length}</button>
          <button className="text-nav" onClick={() => openDrawer("settings")}>设置</button>
          <button className="icon-button" onClick={togglePause} disabled={phase === "intro" || phase === "completed" || drawer !== null}>
            {phase === "paused" ? "继续" : "暂停"}
          </button>
        </div>
      </header>

      <section className="expedition-layout">
        <aside className="field-notes" aria-label="远征记录">
          <div className="section-kicker">FIELD NOTES · {currentScene.id.slice(0, 3).toUpperCase()}</div>
          <div className="route-title-row">
            <h2>{currentRoute.displayName}</h2>
            <span>{currentRoute.difficulty === "easy" ? "入门" : currentRoute.difficulty === "normal" ? "标准" : "挑战"}</span>
          </div>
          <p>{currentRoute.description}</p>

          <div className="route-track" aria-label="合成路线">
            {currentRoute.tiers.map((tier) => (
              <div className={`route-tier${isTierDiscovered(tier, discoveredPalIds) ? " is-found" : ""}`} key={tier.palId}>
                <PalMark tier={tier} compact />
                <span>
                  <small>TIER {String(tier.tier).padStart(2, "0")}</small>
                  <b>{isTierDiscovered(tier, discoveredPalIds) ? tier.displayName : "未发现"}</b>
                </span>
              </div>
            ))}
          </div>

          <dl className="field-stats">
            <div><dt>历史合成</dt><dd>{profile.totalMerges}</dd></div>
            <div><dt>场上个体</dt><dd>{entityCount}</dd></div>
            <div><dt>路线最高</dt><dd>{routeBestTier} / {currentRoute.tiers.length}</dd></div>
          </dl>
        </aside>

        <section className="board-column" aria-label="游戏场地">
          <div className="board-meta">
            <span>{currentScene.subtitle}</span>
            <span className="live-dot">{modifierLabel(currentScene)}</span>
          </div>

          <div className="game-frame">
            <GameBoard
              key={`${currentScene.id}:${currentRoute.id}:${sessionEpoch}`}
              scene={currentScene}
              route={currentRoute}
              contentVersion={runtimeContent.contentVersion}
              seed={selection.seed}
              onSessionReady={handleSessionReady}
            />

            <div className="board-hud board-hud--top">
              <div className="coin-counter"><span>调查金币</span><strong>{profile.coins}</strong></div>
              <div className="overload-meter">
                <span>终端负载</span>
                <i><b style={{ transform: `scaleX(${overload})` }} /></i>
              </div>
              {combo > 1 && <div className="combo-badge">{combo} 连锁</div>}
            </div>

            {phase !== "intro" && phase !== "completed" && (
              <aside className="mobile-mission-strip" aria-label="移动端任务摘要">
                <div>
                  <span>ACTIVE ORDER{orders.length > 1 ? ` · ${orders.length}` : ""}</span>
                  <b>{orders[0]?.pal.displayName ?? "接收中"}</b>
                  {orders[0] && <em>+{orders[0].reward}</em>}
                </div>
                <div>
                  <span>NEXT SPECIMEN</span>
                  <b>{nextPal?.displayName ?? "准备中"}</b>
                  {nextPal && <em>T{nextPal.tier}</em>}
                </div>
              </aside>
            )}

            {profile.settings.developerHud && (
              <aside className="debug-panel" aria-label="开发诊断数据">
                <div className="debug-heading"><span>LIVE DIAGNOSTICS</span><b>{debug.contentVersion}</b></div>
                <dl>
                  <div><dt>FPS</dt><dd>{debug.fps}</dd></div>
                  <div><dt>TICK</dt><dd>{debug.tick}</dd></div>
                  <div><dt>PHYSICS</dt><dd>{debug.physicsMs}ms</dd></div>
                  <div><dt>BODIES</dt><dd>{debug.activeBodies}</dd></div>
                  <div><dt>SLEEP</dt><dd>{debug.sleepingBodies}</dd></div>
                  <div><dt>MERGE Q</dt><dd>{debug.mergeQueue}</dd></div>
                  <div><dt>DRAWS</dt><dd>{debug.drawCalls}</dd></div>
                  <div><dt>TRIS</dt><dd>{debug.triangles}</dd></div>
                </dl>
                <p>RNG · {debug.rngState.toString(16).toUpperCase().padStart(8, "0")}</p>
                <p>ASSET · {debug.textureSource}</p>
                <p>{debug.layoutId} · {debug.routeId} · E{debug.eventCount}</p>
                <p>{debug.recentEvent}</p>
              </aside>
            )}

            <div className="terminal-label">
              <span>DELIVERY</span>
              <strong>任务终端</strong>
            </div>

            <div className="throw-hint">
              <span className="gesture-line" />
              <span>按住场地向上瞄准</span>
            </div>

            {phase === "playing" && !tutorialComplete(profile) && !profile.tutorial.dismissed && (
              <section className="field-guide" aria-label="新手调查指南">
                <div>
                  <span>FIRST EXPEDITION</span>
                  <strong>调查员入门</strong>
                </div>
                <ol>
                  <li className={profile.tutorial.thrown ? "is-done" : ""}>投出一枚帕鲁球</li>
                  <li className={profile.tutorial.merged ? "is-done" : ""}>让两只同阶帕鲁相撞</li>
                  <li className={profile.tutorial.delivered ? "is-done" : ""}>将订单目标送入顶部终端</li>
                  <li className={profile.tutorial.usedSkill ? "is-done" : ""}>使用一次场地技能</li>
                </ol>
                <button onClick={dismissTutorial}>稍后再看</button>
              </section>
            )}

            {toast && phase !== "intro" && <div className="game-toast" key={toast}>{toast}</div>}

            {phase === "intro" && (
              <div className="game-overlay intro-overlay">
                <div className="intro-copy">
                  <span className="eyebrow">EXPEDITION ATLAS · 08 BIOMES</span>
                  <h2>{currentScene.displayName}<br /><em>{currentRoute.displayName}</em></h2>
                  <p>{currentScene.description}</p>

                  <div className="scene-picker" aria-label="选择调查区">
                    {scenes.map((scene) => {
                      const unlock = sceneUnlocks.get(scene.id) ?? sceneUnlockProgress(scene, profile, runtimeRouteIds);
                      const unlockLabel = sceneUnlockLabel(scene, unlock);
                      return (
                        <button
                          key={scene.id}
                          className={`${scene.id === currentScene.id ? "is-selected" : ""}${unlock.unlocked ? "" : " is-locked"}`}
                          onClick={() => chooseScene(scene)}
                          title={unlock.unlocked ? scene.description : `${scene.displayName} · ${unlockLabel}`}
                          aria-label={unlock.unlocked ? `选择${scene.displayName}` : `${scene.displayName}尚未开放：${unlockLabel}`}
                          disabled={!unlock.unlocked}
                        >
                          <i style={{ background: scene.palette.ground }} />
                          <span>{scene.displayName}</span>
                          {!unlock.unlocked && <em>{unlockLabel}</em>}
                        </button>
                      );
                    })}
                  </div>

                  <div className="route-picker" aria-label="选择合成路线">
                    <span>路线</span>
                    {availableRoutes.map((route) => (
                      <button
                        key={route.id}
                        className={route.id === currentRoute.id ? "is-selected" : ""}
                        onClick={() => chooseRoute(route)}
                      >
                        {route.displayName}
                      </button>
                    ))}
                  </div>

                  <button className="primary-action" onClick={start}>进入合成场 <span>→</span></button>
                  <small>场地、路线和棋盘状态会保存在本机</small>
                </div>
              </div>
            )}

            {phase === "paused" && (
              <div className="game-overlay pause-overlay">
                <div>
                  <span className="eyebrow">FIELD PAUSED</span>
                  <h2>远征已暂停</h2>
                  <button className="primary-action" onClick={togglePause}>返回{currentScene.displayName}</button>
                </div>
              </div>
            )}

            {phase === "completed" && (
              <div className="game-overlay complete-overlay">
                <div className="completion-orbit"><span>空涡龙</span></div>
                <span className="eyebrow">ROUTE COMPLETE</span>
                <h2>{currentRoute.displayName}完成</h2>
                <p>空涡龙已记录进图鉴。你可以再次挑战，或返回调查图选择新的场地与路线。</p>
                {newlyUnlockedScenes.length > 0 && (
                  <div className="field-access-unlocked" role="status">
                    <span>NEW FIELD ACCESS</span>
                    <strong>{newlyUnlockedScenes.map((scene) => scene.displayName).join(" · ")}</strong>
                    <small>新的调查区已加入远征图</small>
                  </div>
                )}
                <div className="completion-actions">
                  <button className="primary-action" onClick={restart}>再次远征</button>
                  <button className="secondary-action" onClick={returnToAtlas}>返回调查图</button>
                </div>
              </div>
            )}
          </div>
        </section>

        <aside className="mission-panel" aria-label="任务和技能">
          <section className="mission-ticket">
            <div className="ticket-heading">
              <span>ACTIVE ORDER</span>
              <b>{profile.routesCompleted.includes(currentRoute.id) ? "ROUTE CLEARED" : `NO. ${String(profile.totalMerges + 1).padStart(4, "0")}`}</b>
            </div>
            {orders.length > 0 ? (
              <div className={`order-list${orders.length > 1 ? " has-multiple" : ""}`}>
                {orders.map((order, index) => (
                  <div className="order-target" key={order.id}>
                    <PalMark tier={order.pal} />
                    <div>
                      <small>{orders.length > 1 ? `订单 ${String.fromCharCode(65 + index)}` : "将目标推入顶部终端"}</small>
                      <h2>{order.pal.displayName}</h2>
                      <p>{order.pal.epithet}</p>
                    </div>
                    <strong className="reward">+{order.reward}</strong>
                  </div>
                ))}
              </div>
            ) : <p>正在接收任务……</p>}
          </section>

          <section className="next-specimen">
            <div>
              <span className="section-kicker">NEXT SPECIMEN</span>
              <h2>下一只</h2>
            </div>
            {nextPal && <div className="next-row"><PalMark tier={nextPal} /><strong>{nextPal.displayName}</strong></div>}
            <button className="text-action" onClick={() => sessionRef.current?.rerollNext()} disabled={phase !== "playing"}>
              重抽 · {rerollCost(profile)} 金币
            </button>
          </section>

          <section className="skill-rack">
            <div className="section-kicker">FIELD EQUIPMENT</div>
            <h2>场地技能</h2>
            <button onClick={() => sessionRef.current?.useMagnet()} disabled={phase !== "playing" || magnetCooldown > 0}>
              <span className="skill-glyph">⌁</span>
              <span><b>同类磁吸</b><small>拉近附近同阶帕鲁</small></span>
              <em>{magnetCooldown > 0 ? `${magnetCooldown}s` : "就绪"}</em>
            </button>
            <button onClick={() => sessionRef.current?.useShake()} disabled={phase !== "playing" || shakeCooldown > 0}>
              <span className="skill-glyph">≋</span>
              <span><b>场地震荡</b><small>重新打散拥挤棋盘</small></span>
              <em>{shakeCooldown > 0 ? `${shakeCooldown}s` : "就绪"}</em>
            </button>
          </section>

          <div className="operator-note">
            <span>{modifierLabel(currentScene)}</span>
            <p>{currentScene.description}</p>
          </div>
        </aside>
      </section>

      {drawer && <button className="drawer-scrim" aria-label="关闭侧栏" onClick={closeDrawer} />}
      {drawer && <aside className="bureau-drawer is-open" aria-label={drawer === "research" ? "研究台" : drawer === "archive" ? "帕鲁图鉴" : "游戏设置"}>
        <div className="drawer-heading">
          <div>
            <span>{drawer === "research" ? "BUREAU RESEARCH" : drawer === "archive" ? "SPECIMEN ARCHIVE" : "FIELD PREFERENCES"}</span>
            <h2>{drawer === "research" ? "永久研究台" : drawer === "archive" ? "帕鲁调查图鉴" : "调查设置"}</h2>
          </div>
          <button onClick={closeDrawer} aria-label="关闭">×</button>
        </div>

        {drawer === "research" && (
          <div className="research-content">
            <div className="research-ledger">
              <div><small>研究等级</small><strong>R{researchRank(profile)}</strong></div>
              <div><small>调查金币</small><strong>{profile.coins}</strong></div>
              <div><small>完成订单</small><strong>{profile.ordersCompleted}</strong></div>
              <div><small>收录帕鲁</small><strong>{profile.discoveredPalIds.length}</strong></div>
            </div>
            <p className="drawer-intro">升级对所有场地和路线永久生效。完成订单与首次完成路线可以获得更多调查金币。</p>
            <div className="upgrade-list">
              {upgrades.map((upgrade) => {
                const level = profile.upgrades[upgrade.id];
                const maxed = level >= upgrade.maxLevel;
                const cost = upgradeCost(upgrade, level);
                return (
                  <article className="upgrade-row" key={upgrade.id}>
                    <div className="upgrade-index">{String(upgrades.indexOf(upgrade) + 1).padStart(2, "0")}</div>
                    <div>
                      <span>{upgrade.eyebrow}</span>
                      <h3>{upgrade.name}</h3>
                      <p>{upgrade.description}</p>
                      <div className="level-pips" aria-label={`${level} / ${upgrade.maxLevel} 级`}>
                        {Array.from({ length: upgrade.maxLevel }, (_, index) => <i className={index < level ? "is-filled" : ""} key={index} />)}
                      </div>
                    </div>
                    <button onClick={() => buyUpgrade(upgrade.id)} disabled={maxed || profile.coins < cost}>
                      {maxed ? "已完成" : `${cost} 金币`}
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {drawer === "archive" && (
          <div className="archive-content">
            <div className="archive-progress" aria-label={`已收录 ${profile.discoveredPalIds.length} / ${palCatalog.length}`}>
              <div>
                <small>ARCHIVE COVERAGE</small>
                <strong>{String(profile.discoveredPalIds.length).padStart(2, "0")}<em> / {String(palCatalog.length).padStart(2, "0")}</em></strong>
              </div>
              <span><i style={{ transform: `scaleX(${profile.discoveredPalIds.length / palCatalog.length})` }} /></span>
            </div>
            <p className="drawer-intro">帕鲁首次从球中出现或完成合成后即写入档案。未知记录保留轮廓和路线线索，不提前公开名称。</p>
            <ol className="archive-ledger">
              {palCatalog.map((pal, index) => {
                const discovered = discoveredPalIds.has(pal.id);
                const routeNames = archiveRoutesByPalId.get(pal.id) ?? [];
                return (
                  <li className={discovered ? "is-discovered" : "is-unknown"} key={pal.id}>
                    <span className="archive-number">PC-{String(index + 1).padStart(3, "0")}</span>
                    <div className="archive-portrait" style={{ "--pal-color": pal.color, "--pal-accent": pal.accent } as CSSProperties}>
                      <img src={`/assets/pals/${pal.id}/portrait.png`} alt="" loading="lazy" />
                    </div>
                    <div className="archive-identity">
                      <span>{discovered ? pal.epithet : "未确认生态记录"}</span>
                      <h3>{discovered ? pal.displayName : "未知帕鲁"}</h3>
                      <p>{routeNames.join(" · ")}</p>
                    </div>
                    <div className="archive-rarity" aria-label={discovered ? `${pal.gameplay.rarity} 星稀有度` : "稀有度未知"}>
                      {Array.from({ length: 5 }, (_, rarityIndex) => <i className={discovered && rarityIndex < pal.gameplay.rarity ? "is-filled" : ""} key={rarityIndex} />)}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {drawer === "settings" && (
          <div className="settings-content">
            <p className="drawer-intro">反馈设置会立即生效，并随调查员档案保存在本机。</p>
            {([
              ["soundEnabled", "合成音效", "投掷、合成、订单与完成提示音"],
              ["hapticsEnabled", "触觉反馈", "支持设备上的短促震动反馈"],
              ["reducedMotion", "减少动态效果", "关闭非必要的进入与循环动画"],
              ["highContrast", "高对比模式", "强化文字、边界与交互控件的对比度"],
              ["developerHud", "开发诊断 HUD", "显示 FPS、物理耗时、刚体、Draw Calls 与 RNG 状态"],
            ] as const).map(([key, label, description]) => (
              <label className="setting-row" key={key}>
                <span><strong>{label}</strong><small>{description}</small></span>
                <input type="checkbox" checked={profile.settings[key]} onChange={(event) => updateSetting(key, event.target.checked)} />
                <i aria-hidden="true" />
              </label>
            ))}
            <div className="tutorial-reset">
              <span><strong>新手调查指南</strong><small>重新显示投掷、合成、订单与技能清单</small></span>
              <button onClick={restartTutorial}>重新开始</button>
            </div>
          </div>
        )}
      </aside>}
    </main>
  );
}

export default App;
