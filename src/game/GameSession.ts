import * as THREE from "three";
import {
  Bodies,
  Body,
  Composite,
  Engine,
  Events,
  Sleeping,
  Vector,
  type IEventCollision,
} from "matter-js";
import { loadAssetManifest, loadTextureAtlasManifest, versionedAssetUrl } from "../content/assetCatalog";
import type { TextureAtlasEntry } from "../content/assetSchemas";
import {
  MAGNET_DURATION_TICKS,
  doubleOrderChance,
  isSkillUnlocked,
  magnetDetectionRange,
  magnetCooldownTicks,
  launcherCooldownTicks,
  orderRewardMultiplier,
  rerollCost,
  updraftCooldownTicks,
  updraftDurationTicks,
  updraftForceMultiplier,
} from "../content/progression";
import { getLayoutVariant, getSensorZone, selectLayoutVariant, zoneContainsPoint } from "../content/sceneCompiler";
import { compileRouteIndex, type CompiledRouteIndex } from "../content/routeIndex";
import type { LayoutVariant, MergeRoute, PalTier, SceneDefinition, SensorZone, StaticBody, ZoneGeometry } from "../content/schemas";
import { indexTextureAtlasEntries, selectTextureAtlasVariant } from "../content/textureAtlas";
import { recordEarnedCoins, recordTutorialEvent, type Profile } from "../persistence/profile";
import { translate, type Language } from "../i18n";
import { hasPersistableOrders, type RunSave } from "../persistence/runSave";
import {
  FIXED_STEP_MS,
  MAX_STEPS_PER_FRAME,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from "./constants";
import {
  aimGuideLengthForArena,
  launchPowerScaleForLauncher,
  launcherVisualDiameterForDock,
  launcherWorldX,
  launcherWorldY,
  responsiveArenaMetrics,
  type ResponsiveArenaMetrics,
} from "./arenaLayout";
import { formatGameEvent, GameCommandSchema, GameEventJournal, type GameCommand, type GameEvent } from "./domain";
import { DELIVERY_CONFIRM_TICKS, deliveryTimeline, isManualDeliveryReady, isOrderPreviewComplete, type DeliveryTimeline } from "./deliveryTimeline";
import { pointAtFixedDistance, pointerToWorldPoint } from "./input";
import { PalVisualPool, type PalVisualMesh } from "./palVisualPool";
import type { FeedbackPort, GameEventSink, RunRepository } from "./ports";
import { stabilizeDynamicBody } from "./physicsStability";
import { buildOrderTierPlan, canMergeOnContact, chooseSpawnTier, isDoubleOrderRoll, launchSpeedForDistance, launcherSafetyForce, mergeCoinReward, orderReward, palPhysicsMass, xorshift32 } from "./rules";
import { RenderRecoveryState } from "./renderRecovery";
import { disposeSceneGraphResources, disposeTextureResources } from "./renderResources";
import { RunPhaseState } from "./runPhase";
import { updraftPulseSpecs } from "./skillEffects";
import { SceneSensorTracker } from "./sceneSensors";
import { buildDeliveryTerminalVisual, type DeliveryTerminalVisual } from "./deliveryTerminalVisual";
import { buildSceneVisuals, updateSceneVisuals } from "./sceneVisuals";

type EntityState = "active" | "merging" | "delivering" | "destroyed";

interface PalEntity {
  id: string;
  sequence: number;
  tier: PalTier;
  state: EntityState;
  body: Body;
  view: PalVisualMesh;
  rewardMultiplier: number;
  bornAtTick: number;
}

interface BallEntity {
  body: Body;
  view: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  tier: PalTier;
  bornAtTick: number;
  openRequested: boolean;
  mergeTargetEntityId?: string;
}

interface MergeCandidate {
  a: string;
  b: string;
}

interface BurstFx {
  mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  age: number;
  duration: number;
  startScale: number;
  endScale: number;
  initialOpacity: number;
}

interface PendingDeliveryFlight {
  id: string;
  pal: PalTier;
  startXPercent: number;
  startYPixels: number;
  startAtTick: number;
  endAtTick: number;
}

interface PendingCoinReward {
  id: string;
  reward: number;
  startAtTick: number;
  endAtTick: number;
}

interface PendingMergeCoinReward {
  id: string;
  reward: number;
  startXPercent: number;
  startYPixels: number;
}

interface ActiveOrder {
  id: string;
  pal: PalTier;
  createdAtTick: number;
  baseReward: number;
  rewardMultiplier: number;
  rolledDoubleReward: boolean;
  reward: number;
  doubleReward: boolean;
}

export interface GameSnapshot {
  nextPal: PalTier;
  orders: ActiveOrder[];
  highestTier: number;
  entityCount: number;
  combo: number;
  overload: number;
  magnetCooldown: number;
  updraftCooldown: number;
  orderRescueAvailable: boolean;
  throwCooldown: number;
  throwCooldownTotal: number;
  orderTransition: "idle" | "completing" | "refreshing";
  deliveryFlight: { id: string; pal: PalTier; startXPercent: number; startYPixels: number } | null;
  coinFlight: { id: string; reward: number } | null;
  mergeCoinFlight: { id: string; reward: number; startXPercent: number; startYPixels: number } | null;
  mergeSticker: {
    id: string;
    label: "GOOD" | "AMAZING" | "UNBELIEVABLE";
    tier: number;
    startXPercent: number;
    startYPixels: number;
  } | null;
  ordersCompletedThisRun: number;
  targetOrders: number;
  completionSummary: {
    mergeCounts: Record<string, number>;
    ordersCompleted: number;
    coinsEarned: number;
  };
  debug: {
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
  };
}

interface GameSessionOptions {
  onSnapshot: (snapshot: GameSnapshot) => void;
  onProfile: (profile: Profile) => void;
  getProfile: () => Profile;
  onComplete: () => void;
  runRepository: RunRepository;
  feedback: FeedbackPort;
  eventSink: GameEventSink;
  contentVersion: string;
  seed: number;
  language: Language;
}

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

export class GameSession {
  private readonly engine = Engine.create({ enableSleeping: true });
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(
    -WORLD_WIDTH / 2,
    WORLD_WIDTH / 2,
    WORLD_HEIGHT / 2,
    -WORLD_HEIGHT / 2,
    0.1,
    100,
  );
  private readonly renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  private readonly burstGeometry = new THREE.RingGeometry(18, 25, 32);
  private readonly ballTexture: THREE.Texture;
  private readonly clockSeed: number;
  private rng: ReturnType<typeof xorshift32>;
  private readonly entities = new Map<string, PalEntity>();
  private readonly bodyToEntity = new Map<number, string>();
  private readonly tierTextures = new Map<number, THREE.CanvasTexture>();
  private readonly externalTextures = new Map<string, THREE.Texture>();
  private readonly palVisualPool = new PalVisualPool();
  private atlasTexture: THREE.Texture | null = null;
  private atlasEntries = new Map<string, TextureAtlasEntry>();
  private readonly bursts: BurstFx[] = [];
  private readonly options: GameSessionOptions;
  private readonly host: HTMLElement;
  private readonly sceneDefinition: SceneDefinition;
  private readonly route: MergeRoute;
  private readonly routeIndex: CompiledRouteIndex;
  private readonly orderTierPlan: number[];
  private readonly layout: LayoutVariant;
  private readonly deliveryZone: SensorZone;
  private readonly dangerZone: SensorZone;
  private readonly modifierZone: SensorZone;
  private readonly restorableRun: RunSave | null;

  private tx(source: string, variables?: Readonly<Record<string, string | number>>) {
    return translate(this.options.language, source, variables);
  }
  private readonly sensorTracker = new SceneSensorTracker();
  private readonly eventJournal = new GameEventJournal();
  private readonly renderRecovery = new RenderRecoveryState();
  private readonly runPhase = new RunPhaseState();
  private readonly commandQueue: GameCommand[] = [];
  private readonly queuedCommandTypes = new Set<GameCommand["type"]>();

  private readonly balls = new Map<number, BallEntity>();
  private nextPal: PalTier;
  private orders: ActiveOrder[] = [];
  private mergeCandidates: MergeCandidate[] = [];
  private readonly mergeCandidateKeys = new Set<string>();
  private readonly activeEntityScratch: PalEntity[] = [];
  private rafId = 0;
  private lastTime = 0;
  private accumulator = 0;
  private tick = 0;
  private idCounter = 0;
  private pauseRevision = 0;
  private disposed = false;
  private abandoned = false;
  private forceDoubleOrders = false;
  private arenaHeight = WORLD_HEIGHT;
  private launcherPoint = new THREE.Vector2();
  private aimPoint = new THREE.Vector2();
  private aimLine!: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private launcher!: THREE.Group;
  private ground!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private lane!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private sceneVisuals: THREE.Group | null = null;
  private deliveryTerminal: DeliveryTerminalVisual | null = null;
  private readonly reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private leftWall: Body | null = null;
  private rightWall: Body | null = null;
  private bottomWall: Body | null = null;
  private boundaryHeight = WORLD_HEIGHT;
  private deliveryZoneLabel: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
  private deliveryZoneLabelShownAt = 0;
  private resizeObserver: ResizeObserver;
  private overloadTicks = 0;
  private combo = 0;
  private comboTicks = 0;
  private highestTier = 1;
  private magnetTicks = 0;
  private magnetCooldownTicks = 0;
  private updraftTicks = 0;
  private updraftCooldownTicks = 0;
  private updraftStrength = 1;
  private throwCooldownTicks = 0;
  private ordersCompletedThisRun = 0;
  private coinsEarnedThisRun = 0;
  private mergeCounts: Record<string, number> = {};
  private readonly deliveryRemovalTicks = new Map<string, number>();
  private readonly deliveryContactStartedAt = new Map<string, number>();
  private orderCompletionUntilTick = 0;
  private orderRefreshAnimationUntilTick = 0;
  private pendingRunCompletionAtTick = 0;
  private deliveryFlight: GameSnapshot["deliveryFlight"] = null;
  private pendingDeliveryFlight: PendingDeliveryFlight | null = null;
  private coinFlight: GameSnapshot["coinFlight"] = null;
  private pendingCoinReward: PendingCoinReward | null = null;
  private readonly pendingMergeCoinRewards: PendingMergeCoinReward[] = [];
  private mergeCoinFlight: GameSnapshot["mergeCoinFlight"] = null;
  private mergeCoinFlightUntilTick = 0;
  private mergeSticker: GameSnapshot["mergeSticker"] = null;
  private mergeStickerUntilTick = 0;
  private smoothedFps = 60;
  private physicsMs = 0;
  private drawCalls = 0;
  private triangles = 0;
  private lastDomainEvent = "session:created";
  private textureSource = "loading";

  constructor(
    host: HTMLElement,
    sceneDefinition: SceneDefinition,
    route: MergeRoute,
    options: GameSessionOptions,
  ) {
    this.host = host;
    this.options = options;
    this.clockSeed = options.seed >>> 0 || 0x6d2b79f5;
    this.rng = xorshift32(this.clockSeed);
    this.sceneDefinition = sceneDefinition;
    this.route = route;
    this.routeIndex = compileRouteIndex(route);
    const orderRng = xorshift32(this.clockSeed ^ 0xa511e9b3);
    const tutorialFirstOrderTier = sceneDefinition.campaign.kind === "mainline" && sceneDefinition.campaign.order === 1
      ? 3
      : undefined;
    this.orderTierPlan = buildOrderTierPlan(sceneDefinition.campaign.targetOrders, () => orderRng.next(), tutorialFirstOrderTier);
    this.ballTexture = new THREE.TextureLoader().load(`/assets/spheres/${sceneDefinition.campaign.sphereAsset}.webp`);
    this.ballTexture.colorSpace = THREE.SRGBColorSpace;
    this.ballTexture.minFilter = THREE.LinearFilter;
    this.ballTexture.magFilter = THREE.LinearFilter;
    const savedRun = this.options.runRepository.load();
    this.restorableRun = savedRun
      && savedRun.contentVersion === this.options.contentVersion
      && savedRun.sceneId === sceneDefinition.id
      && savedRun.routeId === route.id
      ? savedRun
      : null;
    this.layout = this.restorableRun
      ? getLayoutVariant(sceneDefinition, this.restorableRun.layoutVariantId)
      : selectLayoutVariant(sceneDefinition, this.clockSeed);
    this.deliveryZone = getSensorZone(this.layout, "delivery");
    this.dangerZone = getSensorZone(this.layout, "danger");
    this.modifierZone = getSensorZone(this.layout, "modifier");
    const initialArena = this.measureArena();
    const initialLauncherAnchor = this.measureLauncherDockAnchor();
    this.arenaHeight = initialArena.worldHeight;
    this.launcherPoint.set(
      launcherWorldX(initialArena, this.host.clientWidth, initialLauncherAnchor?.centerX, this.layout.launcher.x),
      launcherWorldY(initialArena, initialLauncherAnchor?.centerY),
    );
    this.aimPoint.set(
      this.launcherPoint.x,
      this.launcherPoint.y - aimGuideLengthForArena(this.arenaHeight),
    );
    this.nextPal = route.tiers[0];
    const initialOrderMultiplier = route.rewardMultiplier * orderRewardMultiplier(this.options.getProfile());
    const initialOrderReward = orderReward(route.tiers[0], initialOrderMultiplier);
    this.orders = [{
      id: "order-0",
      pal: route.tiers[0],
      createdAtTick: 0,
      baseReward: initialOrderReward,
      rewardMultiplier: initialOrderMultiplier,
      rolledDoubleReward: false,
      reward: initialOrderReward,
      doubleReward: false,
    }];
    this.engine.gravity.x = 0;
    this.engine.gravity.y = 0;
    this.engine.gravity.scale = 0;

    this.camera.position.z = 10;
    this.camera.bottom = WORLD_HEIGHT / 2 - this.arenaHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setClearColor(sceneDefinition.palette.sky, 1);
    this.renderer.domElement.className = "game-canvas";
    this.renderer.domElement.setAttribute("aria-label", this.tx("{scene}合成场", { scene: sceneDefinition.displayName }));
    this.host.appendChild(this.renderer.domElement);

    this.buildScene();
    this.buildWorld();
    this.bindEvents();
    void this.hydrateAssetTextures();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
    if (!this.restoreRun()) {
      this.chooseNextPal();
      this.generateOrders();
    }
    this.runPhase.markReady();
    this.emitSnapshot();
    this.rafId = requestAnimationFrame(this.frame);
  }

  start() {
    if (!this.runPhase.start()) return;
    this.showDeliveryZoneLabel();
    this.recordEvent({ type: "session.started", tick: this.tick, layoutId: this.layout.id, routeId: this.route.id });
    this.emitSnapshot();
  }

  setPaused(paused: boolean) {
    if (!this.runPhase.hasStarted || this.runPhase.phase === "completed") return;
    const changed = paused ? this.runPhase.pause() : this.runPhase.resume();
    if (changed) this.pauseRevision += 1;
    this.lastTime = performance.now();
  }

  setDoubleOrderOverride(enabled: boolean) {
    this.forceDoubleOrders = enabled;
    let changed = false;
    for (const order of this.orders) {
      const doubleReward = enabled || order.rolledDoubleReward;
      const reward = order.baseReward * (doubleReward ? 2 : 1);
      if (order.doubleReward === doubleReward && order.reward === reward) continue;
      order.doubleReward = doubleReward;
      order.reward = reward;
      changed = true;
    }
    if (!changed) return;
    this.emitSnapshot();
  }

  setPalOutlineWidth(width: number) {
    this.palVisualPool.setOutlineWidth(width);
  }

  abandonRun() {
    this.abandoned = true;
    this.options.runRepository.clear();
  }

  restart() {
    this.settleAllMergeCoinRewards(false);
    for (const entity of [...this.entities.values()]) this.removePal(entity);
    for (const ball of [...this.balls.values()]) this.removeBall(ball);
    this.tick = 0;
    this.accumulator = 0;
    this.combo = 0;
    this.comboTicks = 0;
    this.overloadTicks = 0;
    this.highestTier = 1;
    this.magnetTicks = 0;
    this.magnetCooldownTicks = 0;
    this.updraftTicks = 0;
    this.updraftCooldownTicks = 0;
    this.updraftStrength = 1;
    this.throwCooldownTicks = 0;
    this.ordersCompletedThisRun = 0;
    this.coinsEarnedThisRun = 0;
    this.mergeCounts = {};
    this.deliveryRemovalTicks.clear();
    this.deliveryContactStartedAt.clear();
    this.orderCompletionUntilTick = 0;
    this.orderRefreshAnimationUntilTick = 0;
    this.pendingRunCompletionAtTick = 0;
    this.deliveryFlight = null;
    this.pendingDeliveryFlight = null;
    this.coinFlight = null;
    this.pendingCoinReward = null;
    this.pendingMergeCoinRewards.length = 0;
    this.mergeCoinFlight = null;
    this.mergeCoinFlightUntilTick = 0;
    this.mergeSticker = null;
    this.mergeStickerUntilTick = 0;
    this.commandQueue.length = 0;
    this.queuedCommandTypes.clear();
    this.eventJournal.clear();
    this.options.runRepository.clear();
    this.rng = xorshift32((Date.now() ^ 0x85ebca6b) >>> 0);
    this.runPhase.restart();
    this.showDeliveryZoneLabel();
    this.chooseNextPal();
    this.generateOrders();
    this.recordEvent({ type: "session.started", tick: this.tick, layoutId: this.layout.id, routeId: this.route.id });
    this.emitSnapshot();
  }

  useMagnet() {
    return this.enqueueCommand({ type: "use-magnet" });
  }

  useUpdraft() {
    return this.enqueueCommand({ type: "use-updraft" });
  }

  deliverOrder() {
    return this.enqueueCommand({ type: "deliver-order" });
  }

  rerollNext() {
    return this.enqueueCommand({ type: "reroll-next" });
  }

  private executeMagnet() {
    const profile = this.options.getProfile();
    if (!isSkillUnlocked("magnet", profile) || this.magnetCooldownTicks > 0) return;
    this.magnetTicks = MAGNET_DURATION_TICKS;
    this.magnetCooldownTicks = magnetCooldownTicks(profile);
    const tutorialProfile = recordTutorialEvent(profile, "usedSkill");
    if (tutorialProfile !== profile) this.options.onProfile(tutorialProfile);
    this.createMagnetPulse();
    this.recordEvent({ type: "skill.used", tick: this.tick, skill: "magnet" });
    this.emitSnapshot();
  }

  private executeUpdraft() {
    const profile = this.options.getProfile();
    if (!isSkillUnlocked("updraft", profile) || this.updraftCooldownTicks > 0) return;
    this.updraftTicks = updraftDurationTicks(profile);
    this.updraftStrength = updraftForceMultiplier(profile);
    this.createUpdraftPulse();
    this.updraftCooldownTicks = updraftCooldownTicks(profile);
    const tutorialProfile = recordTutorialEvent(profile, "usedSkill");
    if (tutorialProfile !== profile) this.options.onProfile(tutorialProfile);
    this.recordEvent({ type: "skill.used", tick: this.tick, skill: "updraft" });
    this.emitSnapshot();
  }

  private executeOrderDelivery() {
    const entity = this.findRescuableOrderEntity();
    if (!entity) return;
    const orderIndex = this.orders.findIndex((order) => order.pal.tier === entity.tier.tier);
    if (orderIndex < 0) return;
    this.completeOrderWithEntity(entity, orderIndex, true);
  }

  private executeRerollNext() {
    const profile = this.options.getProfile();
    const cost = rerollCost(profile);
    if (profile.coins < cost) {
      this.options.feedback.emit("error", profile.settings);
      this.emitSnapshot();
      return;
    }
    this.options.onProfile({ ...profile, coins: profile.coins - cost });
    this.chooseNextPal();
    this.recordEvent({ type: "next.rerolled", tick: this.tick, palId: this.nextPal.palId, tier: this.nextPal.tier, cost });
    this.emitSnapshot();
  }

  refreshProfileBenefits() {
    this.emitSnapshot();
    this.persistRun();
  }

  saveProgress() {
    this.finishPendingDeliveryForSave();
    this.persistRun();
  }

  private enqueueCommand(input: GameCommand) {
    if (!this.runPhase.acceptsCommands) return false;
    const command = GameCommandSchema.parse(input);
    if (command.type === "throw" && (this.throwCooldownTicks > 0 || this.queuedCommandTypes.has("throw"))) return false;
    if (command.type !== "throw" && this.queuedCommandTypes.has(command.type)) return false;
    this.commandQueue.push(command);
    this.queuedCommandTypes.add(command.type);
    return true;
  }

  private processCommands() {
    while (this.commandQueue.length > 0) {
      const command = this.commandQueue.shift();
      if (!command) continue;
      this.queuedCommandTypes.delete(command.type);
      switch (command.type) {
        case "throw":
          if (this.throwCooldownTicks === 0) this.throwBall({ x: command.velocityX, y: command.velocityY });
          break;
        case "use-magnet":
          this.executeMagnet();
          break;
        case "use-updraft":
          this.executeUpdraft();
          break;
        case "deliver-order":
          this.executeOrderDelivery();
          break;
        case "reroll-next":
          this.executeRerollNext();
          break;
      }
    }
  }

  private recordEvent(input: GameEvent) {
    const event = this.eventJournal.publish(input);
    this.lastDomainEvent = formatGameEvent(event);
    try {
      this.options.eventSink.publish(event);
    } catch {
      this.lastDomainEvent = `event-sink:error:${event.type}`;
    }
  }

  dispose() {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.finishPendingDeliveryForSave();
    if (!this.abandoned && (this.runPhase.hasStarted || this.entities.size > 0)) this.persistRun();
    this.disposed = true;
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.renderer.domElement.removeEventListener("webglcontextlost", this.onWebGlContextLost);
    this.renderer.domElement.removeEventListener("webglcontextrestored", this.onWebGlContextRestored);
    this.unbindPointerEvents();
    Events.off(this.engine, "collisionStart", this.onCollisionStart);
    Events.off(this.engine, "collisionActive", this.onCollisionStart);
    Events.off(this.engine, "collisionEnd", this.onCollisionEnd);
    for (const entity of [...this.entities.values()]) this.removePal(entity);
    for (const ball of [...this.balls.values()]) this.removeBall(ball);
    this.palVisualPool.dispose();
    disposeTextureResources([
      ...this.tierTextures.values(),
      ...this.externalTextures.values(),
      this.atlasTexture,
      this.ballTexture,
    ]);
    this.burstGeometry.dispose();
    disposeSceneGraphResources(this.scene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private buildWorld() {
    const wallOptions = { isStatic: true, restitution: 0.45, friction: 0.12, label: "wall" };
    this.leftWall = Bodies.rectangle(14, this.arenaHeight / 2, 28, this.arenaHeight, wallOptions);
    this.rightWall = Bodies.rectangle(WORLD_WIDTH - 14, this.arenaHeight / 2, 28, this.arenaHeight, wallOptions);
    this.bottomWall = Bodies.rectangle(WORLD_WIDTH / 2, this.arenaHeight - 14, WORLD_WIDTH, 28, wallOptions);
    this.boundaryHeight = this.arenaHeight;
    const worldBodies = [
      this.leftWall,
      this.rightWall,
      Bodies.rectangle(WORLD_WIDTH / 2, 14, WORLD_WIDTH, 28, wallOptions),
      this.bottomWall,
      ...this.layout.staticBodies.map((body) => this.createMatterStaticBody(body)),
      ...this.layout.sensorZones.map((zone) => {
        const body = this.createMatterSensor(zone);
        this.sensorTracker.registerSensor(body, zone);
        return body;
      }),
    ];
    Composite.add(this.engine.world, worldBodies);
  }

  private buildScene() {
    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD_WIDTH - 28, WORLD_HEIGHT - 28),
      new THREE.MeshBasicMaterial({ color: this.sceneDefinition.palette.ground }),
    );
    this.ground.position.z = -5;
    this.scene.add(this.ground);

    this.lane = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD_WIDTH - 104, WORLD_HEIGHT - 126),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(this.sceneDefinition.palette.ground).lerp(new THREE.Color(this.sceneDefinition.palette.sky), 0.28),
        transparent: true,
        opacity: 0.78,
      }),
    );
    this.lane.position.z = -4;
    this.scene.add(this.lane);
    this.updateArenaSceneBounds();

    const dangerBoundaryY = this.dangerZone.geometry.shape === "rectangle"
      ? this.dangerZone.geometry.y + this.dangerZone.geometry.height / 2
      : this.dangerZone.geometry.y + this.dangerZone.geometry.radius;
    const dangerGeometry = new THREE.BufferGeometry().setFromPoints([
      this.toScene(34, dangerBoundaryY),
      this.toScene(WORLD_WIDTH - 34, dangerBoundaryY),
    ]);
    const dangerLine = new THREE.Line(
      dangerGeometry,
      new THREE.LineDashedMaterial({ color: 0xc96848, dashSize: 13, gapSize: 9, transparent: true, opacity: 0.72 }),
    );
    dangerLine.computeLineDistances();
    dangerLine.position.z = -1;
    this.scene.add(dangerLine);

    this.deliveryTerminal = buildDeliveryTerminalVisual(
      this.deliveryZone,
      this.sceneDefinition.palette,
      (x, y) => this.toScene(x, y),
    );
    this.scene.add(this.deliveryTerminal.group);

    const labelCanvas = document.createElement("canvas");
    labelCanvas.width = 512;
    labelCanvas.height = 96;
    const labelContext = labelCanvas.getContext("2d");
    if (labelContext) {
      labelContext.clearRect(0, 0, labelCanvas.width, labelCanvas.height);
      labelContext.fillStyle = "#fff6d8";
      labelContext.globalAlpha = 1;
      labelContext.font = "bold 62px 'Microsoft YaHei', '微软雅黑', sans-serif";
      labelContext.textAlign = "center";
      labelContext.textBaseline = "middle";
      labelContext.fillText(this.tx("订单交付区"), labelCanvas.width / 2, labelCanvas.height / 2);
      const labelTexture = new THREE.CanvasTexture(labelCanvas);
      labelTexture.colorSpace = THREE.SRGBColorSpace;
      this.externalTextures.set("__delivery-zone-label", labelTexture);
      const labelMaterial = new THREE.MeshBasicMaterial({ map: labelTexture, transparent: true, depthWrite: false });
      const label = new THREE.Mesh(new THREE.PlaneGeometry(168, 31), labelMaterial);
      label.position.copy(this.toScene(this.deliveryZone.geometry.x, this.deliveryZone.geometry.y));
      label.position.z = 0;
      label.visible = true;
      this.deliveryZoneLabel = label;
      this.deliveryZoneLabelShownAt = performance.now();
      this.scene.add(label);
    }

    this.buildModifierZone();
    this.refreshSceneVisuals();
    this.buildStaticBodyViews();

    this.launcher = new THREE.Group();
    const launcherOuter = new THREE.Mesh(
      new THREE.RingGeometry(34, 46, 32),
      new THREE.MeshBasicMaterial({ color: this.sceneDefinition.palette.accent, transparent: true, opacity: 0.92 }),
    );
    const launcherInner = new THREE.Mesh(
      new THREE.CircleGeometry(33, 32),
      new THREE.MeshBasicMaterial({ color: this.sceneDefinition.palette.boundary }),
    );
    this.launcher.add(launcherOuter, launcherInner);
    this.launcher.position.z = 2;
    this.scene.add(this.launcher);
    this.updateLauncherView();

    const lineGeometry = new THREE.BufferGeometry().setFromPoints([
      this.toScene(this.launcherPoint.x, this.launcherPoint.y),
      this.toScene(this.aimPoint.x, this.aimPoint.y),
    ]);
    this.aimLine = new THREE.Line(
      lineGeometry,
      new THREE.LineDashedMaterial({ color: 0xfbf2d5, dashSize: 16, gapSize: 11, transparent: true, opacity: 0.9 }),
    );
    this.aimLine.computeLineDistances();
    this.aimLine.visible = false;
    this.aimLine.position.z = 3;
    this.scene.add(this.aimLine);
  }

  private updateArenaSceneBounds() {
    const groundHeight = this.arenaHeight - 28;
    this.ground.scale.y = groundHeight / (WORLD_HEIGHT - 28);
    this.ground.position.copy(this.toScene(WORLD_WIDTH / 2, this.arenaHeight / 2));
    this.ground.position.z = -5;

    const laneHeight = this.arenaHeight - 126;
    this.lane.scale.y = laneHeight / (WORLD_HEIGHT - 126);
    this.lane.position.copy(this.toScene(WORLD_WIDTH / 2, this.arenaHeight / 2 + 26));
    this.lane.position.z = -4;
  }

  private refreshSceneVisuals() {
    if (this.sceneVisuals) {
      this.scene.remove(this.sceneVisuals);
      disposeSceneGraphResources(this.sceneVisuals);
    }
    this.sceneVisuals = buildSceneVisuals(
      this.sceneDefinition,
      (x, y) => this.toScene(x, y),
      this.arenaHeight,
    );
    this.scene.add(this.sceneVisuals);
  }

  private updateWorldBounds() {
    if (!this.leftWall || !this.rightWall || !this.bottomWall) return;
    const heightRatio = this.arenaHeight / this.boundaryHeight;
    Body.scale(this.leftWall, 1, heightRatio);
    Body.scale(this.rightWall, 1, heightRatio);
    Body.setPosition(this.leftWall, { x: 14, y: this.arenaHeight / 2 });
    Body.setPosition(this.rightWall, { x: WORLD_WIDTH - 14, y: this.arenaHeight / 2 });
    Body.setPosition(this.bottomWall, { x: WORLD_WIDTH / 2, y: this.arenaHeight - 14 });
    this.boundaryHeight = this.arenaHeight;
  }

  private showDeliveryZoneLabel() {
    if (!this.deliveryZoneLabel) return;
    this.deliveryZoneLabelShownAt = performance.now();
    this.deliveryZoneLabel.visible = true;
    this.deliveryZoneLabel.material.opacity = 1;
  }

  private updateDeliveryZoneLabel(now: number) {
    const label = this.deliveryZoneLabel;
    if (!label?.visible || this.deliveryZoneLabelShownAt <= 0) return;
    const elapsed = now - this.deliveryZoneLabelShownAt;
    if (elapsed <= 1000) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || elapsed >= 1320) {
      label.material.opacity = 0;
      label.visible = false;
      return;
    }
    label.material.opacity = 1 - (elapsed - 1000) / 320;
  }

  private buildModifierZone() {
    const { modifier, palette } = this.sceneDefinition;
    if (modifier.type === "surface-friction" && modifier.strength === 1) return;

    const material = new THREE.MeshBasicMaterial({
      color: palette.accent,
      transparent: true,
      opacity: modifier.type === "reward-zone" ? 0.2 : 0.14,
      side: THREE.DoubleSide,
    });
    const zoneGeometry = this.modifierZone.geometry;
    const geometry = modifier.type === "impulse-zone" && zoneGeometry.shape === "circle"
      ? new THREE.RingGeometry(zoneGeometry.radius * 0.66, zoneGeometry.radius, 48)
      : this.createThreeGeometry(zoneGeometry);

    const zone = new THREE.Mesh(geometry, material);
    zone.position.copy(this.toScene(zoneGeometry.x, zoneGeometry.y));
    zone.rotation.z = zoneGeometry.shape === "rectangle" ? -zoneGeometry.angle : 0;
    zone.position.z = -2.5;
    this.scene.add(zone);

    if (modifier.type === "flow-zone") {
      const width = zoneGeometry.shape === "rectangle" ? zoneGeometry.width : zoneGeometry.radius * 2;
      for (let index = -2; index <= 2; index += 1) {
        const flowLine = new THREE.Mesh(
          new THREE.PlaneGeometry(Math.max(42, width * 0.13), 4),
          new THREE.MeshBasicMaterial({ color: palette.accent, transparent: true, opacity: 0.42 }),
        );
        flowLine.position.copy(this.toScene(
          zoneGeometry.x + index * width * 0.14,
          zoneGeometry.y + index * 23,
        ));
        flowLine.position.z = -2;
        this.scene.add(flowLine);
      }
    }
  }

  private buildStaticBodyViews() {
    for (const body of this.layout.staticBodies) {
      const geometry = this.createThreeGeometry(body.geometry);
      const material = new THREE.MeshBasicMaterial({
        color: this.sceneDefinition.palette[body.colorRole],
        transparent: true,
        opacity: 0.82,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.copy(this.toScene(body.geometry.x, body.geometry.y));
      mesh.position.z = -0.8;
      mesh.rotation.z = body.geometry.shape === "rectangle" ? -body.geometry.angle : 0;
      this.scene.add(mesh);
    }
  }

  private createThreeGeometry(geometry: ZoneGeometry): THREE.PlaneGeometry | THREE.CircleGeometry {
    return geometry.shape === "circle"
      ? new THREE.CircleGeometry(geometry.radius, 32)
      : new THREE.PlaneGeometry(geometry.width, geometry.height);
  }

  private createMatterStaticBody(definition: StaticBody) {
    const options = {
      isStatic: true,
      label: `obstacle:${definition.id}`,
      friction: definition.friction,
      restitution: definition.restitution,
    };
    const geometry = definition.geometry;
    return geometry.shape === "circle"
      ? Bodies.circle(geometry.x, geometry.y, geometry.radius, options)
      : Bodies.rectangle(geometry.x, geometry.y, geometry.width, geometry.height, { ...options, angle: geometry.angle });
  }

  private createMatterSensor(zone: SensorZone) {
    const options = { isStatic: true, isSensor: true, label: `sensor:${zone.id}` };
    const geometry = zone.geometry;
    return geometry.shape === "circle"
      ? Bodies.circle(geometry.x, geometry.y, geometry.radius, options)
      : Bodies.rectangle(geometry.x, geometry.y, geometry.width, geometry.height, { ...options, angle: geometry.angle });
  }

  private bindEvents() {
    const canvas = this.renderer.domElement;
    canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("pointercancel", this.onPointerCancel);
    canvas.addEventListener("webglcontextlost", this.onWebGlContextLost);
    canvas.addEventListener("webglcontextrestored", this.onWebGlContextRestored);
    Events.on(this.engine, "collisionStart", this.onCollisionStart);
    Events.on(this.engine, "collisionActive", this.onCollisionStart);
    Events.on(this.engine, "collisionEnd", this.onCollisionEnd);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
  }

  private unbindPointerEvents() {
    const canvas = this.renderer.domElement;
    canvas.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    canvas.removeEventListener("pointerup", this.onPointerUp);
    canvas.removeEventListener("pointercancel", this.onPointerCancel);
  }

  private onPointerDown = (event: PointerEvent) => {
    if (this.throwCooldownTicks > 0 || !this.runPhase.beginAim()) return;
    this.renderer.domElement.setPointerCapture(event.pointerId);
    this.aimPoint.copy(this.pointerToWorld(event));
    this.updateAimLine();
  };

  private onPointerMove = (event: PointerEvent) => {
    const previewsAim = event.pointerType === "mouse" && this.runPhase.phase === "resolving" && this.throwCooldownTicks === 0;
    if (this.runPhase.phase !== "aiming" && !previewsAim) return;
    this.aimPoint.copy(this.pointerToWorld(event));
    this.updateAimLine();
  };

  private onPointerUp = (event: PointerEvent) => {
    if (!this.runPhase.finishAim()) return;
    this.renderer.domElement.releasePointerCapture(event.pointerId);
    this.aimLine.visible = false;
    const target = this.pointerToWorld(event);
    const direction = Vector.sub(target, this.launcherPoint);
    if (direction.y > -70) {
      this.options.feedback.emit("error", this.options.getProfile().settings);
      this.emitSnapshot();
      return;
    }
    const distance = Vector.magnitude(direction);
    const speed = launchSpeedForDistance(
      distance,
      launchPowerScaleForLauncher(this.launcherPoint.y),
    );
    const unit = Vector.normalise(direction);
    this.enqueueCommand({ type: "throw", velocityX: unit.x * speed, velocityY: unit.y * speed });
  };

  private onPointerCancel = () => {
    this.runPhase.finishAim();
    this.aimLine.visible = false;
  };

  private onVisibilityChange = () => {
    if (document.visibilityState === "hidden" && (this.runPhase.hasStarted || this.entities.size > 0)) {
      this.saveProgress();
    }
  };

  private onWebGlContextLost = (event: Event) => {
    event.preventDefault();
    const transition = this.renderRecovery.lose(this.runPhase.phase === "paused", this.pauseRevision);
    if (!transition.changed) return;
    if (transition.shouldPause) this.runPhase.pause();
    this.runPhase.finishAim();
    this.aimLine.visible = false;
    this.lastDomainEvent = "renderer:context-lost";
    if (this.runPhase.hasStarted || this.entities.size > 0) this.persistRun();
    this.emitSnapshot();
  };

  private onWebGlContextRestored = () => {
    const transition = this.renderRecovery.restore(this.pauseRevision);
    if (!transition.changed) return;
    this.renderer.resetState();
    this.resize();
    if (transition.shouldResume && this.runPhase.hasStarted) this.runPhase.resume();
    this.lastTime = performance.now();
    this.lastDomainEvent = "renderer:context-restored";
    this.emitSnapshot();
  };

  private onCollisionStart = (event: IEventCollision<Engine>) => {
    for (const pair of event.pairs) {
      const ball = this.balls.get(pair.bodyA.id) ?? this.balls.get(pair.bodyB.id);
      if (ball) {
        const otherBody = pair.bodyA === ball.body ? pair.bodyB : pair.bodyA;
        if (!otherBody.isSensor) {
          ball.openRequested = true;
          const entityId = this.bodyToEntity.get(otherBody.id);
          const entity = entityId ? this.entities.get(entityId) : undefined;
          if (entity?.state === "active" && entity.tier.tier === ball.tier.tier) ball.mergeTargetEntityId = entityId;
        }
      }
      this.updateSensorOccupancy(pair.bodyA, pair.bodyB, true);
      const a = this.bodyToEntity.get(pair.bodyA.id);
      const b = this.bodyToEntity.get(pair.bodyB.id);
      if (a && b) {
        const [first, second] = a < b ? [a, b] : [b, a];
        const key = `${first}:${second}`;
        if (!this.mergeCandidateKeys.has(key)) {
          this.mergeCandidateKeys.add(key);
          this.mergeCandidates.push({ a: first, b: second });
        }
      }
    }
  };

  private onCollisionEnd = (event: IEventCollision<Engine>) => {
    for (const pair of event.pairs) {
      this.updateSensorOccupancy(pair.bodyA, pair.bodyB, false);
    }
  };

  private updateSensorOccupancy(bodyA: Body, bodyB: Body, entering: boolean) {
    this.sensorTracker.updatePair(bodyA, bodyB, entering);
  }

  private frame = (now: number) => {
    if (this.disposed) return;
    if (!this.lastTime) this.lastTime = now;
    const delta = Math.min(100, now - this.lastTime);
    this.lastTime = now;
    if (delta > 0) this.smoothedFps = this.smoothedFps * 0.92 + (1000 / delta) * 0.08;

    if (this.runPhase.advancesWorld) {
      this.accumulator += delta;
      let steps = 0;
      while (this.accumulator >= FIXED_STEP_MS && steps < MAX_STEPS_PER_FRAME) {
        this.fixedUpdate();
        this.accumulator -= FIXED_STEP_MS;
        steps += 1;
      }
      if (steps === MAX_STEPS_PER_FRAME) this.accumulator = 0;
    }

    this.syncViews();
    this.updateBursts(delta);
    this.updateDeliveryZoneLabel(now);
    updateSceneVisuals(this.sceneVisuals, now / 1000, this.reducedMotion);
    this.deliveryTerminal?.update(now / 1000, this.reducedMotion);
    this.renderer.render(this.scene, this.camera);
    this.drawCalls = this.renderer.info.render.calls;
    this.triangles = this.renderer.info.render.triangles;
    this.rafId = requestAnimationFrame(this.frame);
  };

  private fixedUpdate() {
    const updateStartedAt = performance.now();
    this.tick += 1;
    this.mergeCandidates.length = 0;
    this.mergeCandidateKeys.clear();
    this.processCommands();
    for (const ball of this.balls.values()) if (this.tick - ball.bornAtTick >= 12) this.openBall(ball);
    this.applyMagnet();
    this.applyUpdraft();
    this.applyLauncherSafetyField();
    this.applySceneModifier();
    Engine.update(this.engine, FIXED_STEP_MS);
    for (const ball of this.balls.values()) {
      if (!ball.openRequested) continue;
      const mergeTarget = ball.mergeTargetEntityId ? this.entities.get(ball.mergeTargetEntityId) : undefined;
      if (mergeTarget) this.mergeBallWithPal(ball, mergeTarget);
      else this.openBall(ball, 0.55);
    }
    this.stabilizeBodies();

    this.processMerges();
    this.processDelivery();
    this.processDeliveryAnimations();
    this.processMergeCoinRewards();
    if (this.mergeSticker && this.tick >= this.mergeStickerUntilTick) this.mergeSticker = null;
    if (
      this.orders.length === 0
      && this.ordersCompletedThisRun < this.sceneDefinition.campaign.targetOrders
      && this.orderCompletionUntilTick > 0
      && this.tick >= this.orderCompletionUntilTick
    ) {
      this.fillOrderSlots();
      this.persistRun();
    }
    if (this.pendingRunCompletionAtTick > 0 && this.tick >= this.pendingRunCompletionAtTick) {
      this.pendingRunCompletionAtTick = 0;
      this.completeRun();
    }

    this.comboTicks = Math.max(0, this.comboTicks - 1);
    if (this.comboTicks === 0) this.combo = 0;
    this.magnetTicks = Math.max(0, this.magnetTicks - 1);
    this.magnetCooldownTicks = Math.max(0, this.magnetCooldownTicks - 1);
    this.updraftTicks = Math.max(0, this.updraftTicks - 1);
    this.updraftCooldownTicks = Math.max(0, this.updraftCooldownTicks - 1);
    this.throwCooldownTicks = Math.max(0, this.throwCooldownTicks - 1);

    if (this.tick % 6 === 0) this.emitSnapshot();
    if (this.tick % 300 === 0) this.persistRun();
    this.physicsMs = performance.now() - updateStartedAt;
  }

  private stabilizeBodies() {
    let recovered = 0;
    const launchPowerScale = launchPowerScaleForLauncher(this.launcherPoint.y);
    const stabilityBounds = {
      worldHeight: this.arenaHeight,
      maxDynamicSpeed: 52 * launchPowerScale,
    };
    for (const entity of this.entities.values()) {
      const result = stabilizeDynamicBody(entity.body, entity.tier.collisionRadius, this.launcherPoint, stabilityBounds);
      if (result === "boundary-recovered" || result === "non-finite-reset") recovered += 1;
    }
    for (const ball of this.balls.values()) {
      const result = stabilizeDynamicBody(ball.body, ball.body.circleRadius || 32, this.launcherPoint, stabilityBounds);
      if (result === "boundary-recovered" || result === "non-finite-reset") recovered += 1;
    }
    if (recovered > 0) this.lastDomainEvent = `physics:recovered:${recovered}`;
  }

  private throwBall(velocity: Vector) {
    const radius = 28;
    const body = Bodies.circle(this.launcherPoint.x, this.launcherPoint.y, radius, {
      label: "pal-ball",
      restitution: 0.65,
      friction: 0.05,
      frictionAir: 0.016,
      density: 0.0015,
    });
    Body.setVelocity(body, velocity);
    const thrownPal = this.nextPal;
    const view = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2.4, radius * 2.4),
      new THREE.MeshBasicMaterial({ map: this.ballTexture, transparent: true, depthWrite: false }),
    );
    view.position.z = 4;
    this.scene.add(view);
    Composite.add(this.engine.world, body);
    this.balls.set(body.id, { body, view, tier: thrownPal, bornAtTick: this.tick, openRequested: false });
    this.throwCooldownTicks = launcherCooldownTicks(this.options.getProfile());
    this.chooseNextPal();
    this.recordEvent({ type: "ball.thrown", tick: this.tick, palId: thrownPal.palId, tier: thrownPal.tier });
    const profile = this.options.getProfile();
    const tutorialProfile = recordTutorialEvent(profile, "thrown");
    if (tutorialProfile !== profile) this.options.onProfile(tutorialProfile);
    this.emitSnapshot();
  }

  private openBall(ball: BallEntity, velocityMultiplier = 0.55) {
    const { body, tier } = ball;
    const position = { ...body.position };
    const velocity = { x: body.velocity.x * velocityMultiplier, y: body.velocity.y * velocityMultiplier };
    this.removeBall(ball);
    const spawnedEntity = this.spawnPal(tier, position, velocity);
    this.createBurst(position.x, position.y, tier.color);
    this.recordEvent({ type: "pal.spawned", tick: this.tick, entityId: spawnedEntity.id, palId: tier.palId, tier: tier.tier });
    const profile = this.options.getProfile();
    if (!profile.discoveredPalIds.includes(tier.palId)) {
      this.options.onProfile({ ...profile, discoveredPalIds: [...profile.discoveredPalIds, tier.palId] });
    }
    this.emitSnapshot();
  }

  private mergeBallWithPal(ball: BallEntity, entity: PalEntity) {
    if (!this.balls.has(ball.body.id) || entity.state !== "active" || ball.tier.tier !== entity.tier.tier) {
      if (this.balls.has(ball.body.id)) this.openBall(ball, 0.55);
      return;
    }
    const next = this.routeIndex.nextByTier.get(entity.tier.tier);
    if (!next) {
      this.openBall(ball, 0.55);
      return;
    }
    const totalMass = ball.body.mass + entity.body.mass;
    const position = {
      x: (ball.body.position.x * ball.body.mass + entity.body.position.x * entity.body.mass) / totalMass,
      y: (ball.body.position.y * ball.body.mass + entity.body.position.y * entity.body.mass) / totalMass,
    };
    const velocity = {
      x: ((ball.body.velocity.x * ball.body.mass + entity.body.velocity.x * entity.body.mass) / totalMass) * 0.65,
      y: ((ball.body.velocity.y * ball.body.mass + entity.body.velocity.y * entity.body.mass) / totalMass) * 0.65,
    };
    const from = entity.tier;
    const rewardMultiplier = entity.rewardMultiplier;
    this.removeBall(ball);
    this.removePal(entity);
    this.finishMerge(from, next, position, velocity, rewardMultiplier);
  }

  private removeBall(ball: BallEntity) {
    Composite.remove(this.engine.world, ball.body);
    this.scene.remove(ball.view);
    ball.view.geometry.dispose();
    ball.view.material.dispose();
    this.balls.delete(ball.body.id);
  }

  private spawnPal(tier: PalTier, position: Vector, velocity: Vector, rewardMultiplier = 1) {
    const sequence = ++this.idCounter;
    const id = `pal-${sequence}`;
    const body = Bodies.circle(position.x, position.y, tier.collisionRadius, {
      label: `pal:${tier.tier}`,
      restitution: tier.restitution,
      friction: 0.085,
      frictionStatic: 0.17,
      frictionAir: tier.frictionAir,
      density: tier.density,
      sleepThreshold: 55,
    });
    Body.setMass(body, palPhysicsMass(tier.tier));
    Body.setVelocity(body, velocity);
    Body.setAngularVelocity(body, (this.rng.next() - 0.5) * 0.16);
    const atlasEntry = this.atlasEntries.get(tier.palId);
    const view = this.palVisualPool.acquire({
      key: tier.palId,
      size: tier.renderDiameter,
      texture: this.getTierTexture(tier),
      atlasEntry,
    });
    view.position.z = tier.tier;
    const entity: PalEntity = {
      id,
      sequence,
      tier,
      state: "active",
      body,
      view,
      rewardMultiplier,
      bornAtTick: this.tick,
    };
    this.entities.set(id, entity);
    this.bodyToEntity.set(body.id, id);
    this.sensorTracker.registerEntity(body, id);
    Composite.add(this.engine.world, body);
    this.scene.add(view);
    this.highestTier = Math.max(this.highestTier, tier.tier);
    return entity;
  }

  private removePal(entity: PalEntity) {
    entity.state = "destroyed";
    this.entities.delete(entity.id);
    this.deliveryContactStartedAt.delete(entity.id);
    this.bodyToEntity.delete(entity.body.id);
    this.sensorTracker.unregisterEntity(entity.body, entity.id);
    Composite.remove(this.engine.world, entity.body);
    this.palVisualPool.release(entity.tier.palId, entity.view);
  }

  private processMerges() {
    if (!this.mergeCandidates.length) return;
    const candidates = [...this.mergeCandidates].sort((left, right) => {
      const leftTier = this.entities.get(left.a)?.tier.tier ?? 0;
      const rightTier = this.entities.get(right.a)?.tier.tier ?? 0;
      return rightTier - leftTier;
    });
    const used = new Set<string>();

    for (const candidate of candidates) {
      const a = this.entities.get(candidate.a);
      const b = this.entities.get(candidate.b);
      if (!a || !b || used.has(a.id) || used.has(b.id)) continue;
      if (a.state !== "active" || b.state !== "active") continue;
      const next = this.routeIndex.nextByTier.get(a.tier.tier);
      if (!canMergeOnContact(a.tier.tier, b.tier.tier, Boolean(next)) || !next) continue;

      used.add(a.id);
      used.add(b.id);
      a.state = "merging";
      b.state = "merging";
      const totalMass = a.body.mass + b.body.mass;
      const position = {
        x: (a.body.position.x * a.body.mass + b.body.position.x * b.body.mass) / totalMass,
        y: (a.body.position.y * a.body.mass + b.body.position.y * b.body.mass) / totalMass,
      };
      const velocity = {
        x: ((a.body.velocity.x * a.body.mass + b.body.velocity.x * b.body.mass) / totalMass) * 0.65,
        y: ((a.body.velocity.y * a.body.mass + b.body.velocity.y * b.body.mass) / totalMass) * 0.65,
      };
      const inheritedRewardMultiplier = Math.max(a.rewardMultiplier, b.rewardMultiplier);
      this.removePal(a);
      this.removePal(b);
      this.finishMerge(a.tier, next, position, velocity, inheritedRewardMultiplier);
    }
  }

  private finishMerge(from: PalTier, next: PalTier, position: Vector, velocity: Vector, rewardMultiplier: number) {
    this.spawnPal(next, position, velocity, rewardMultiplier);
    this.createBurst(position.x, position.y, next.accent);
    this.combo = this.comboTicks > 0 ? this.combo + 1 : 1;
    this.comboTicks = 72;
    this.highestTier = Math.max(this.highestTier, next.tier);
    const profile = this.options.getProfile();
    const terminal = next.tier === this.route.tiers.length;
    const mergeReward = mergeCoinReward(next.tier, this.combo);
    this.mergeCounts[next.palId] = (this.mergeCounts[next.palId] ?? 0) + 1;
    this.options.onProfile(recordTutorialEvent({
      ...profile,
      bestTier: Math.max(profile.bestTier, next.tier),
      totalMerges: profile.totalMerges + 1,
      discoveredPalIds: profile.discoveredPalIds.includes(next.palId)
        ? profile.discoveredPalIds
        : [...profile.discoveredPalIds, next.palId],
      routeBestTiers: {
        ...(profile.routeBestTiers ?? {}),
        [this.route.id]: Math.max(profile.routeBestTiers?.[this.route.id] ?? 1, next.tier),
      },
    }, "merged"));
    const hostPosition = this.hostPositionForWorld(position.x, position.y);
    if (mergeReward > 0) {
      this.pendingMergeCoinRewards.push({
        id: `merge-coin-${this.tick}-${++this.idCounter}`,
        reward: mergeReward,
        ...hostPosition,
      });
    }
    if (next.tier >= 5) {
      this.mergeSticker = {
        id: `merge-sticker-${this.tick}-${this.idCounter}`,
        label: next.tier >= 7 ? "UNBELIEVABLE" : next.tier === 6 ? "AMAZING" : "GOOD",
        tier: next.tier,
        ...hostPosition,
      };
      this.mergeStickerUntilTick = this.tick + 84;
    }
    this.recordEvent({ type: "pal.merged", tick: this.tick, fromTier: from.tier, toTier: next.tier, combo: this.combo, terminal });
    if (this.startNextMergeCoinFlight()) this.emitSnapshot();
  }

  private hostPositionForWorld(x: number, y: number) {
    const hostWidth = this.host.clientWidth;
    const hostHeight = this.host.clientHeight;
    const metrics = responsiveArenaMetrics(hostWidth, hostHeight);
    const canvasLeft = (hostWidth - metrics.canvasWidth) / 2;
    return {
      startXPercent: hostWidth > 0 ? clamp(((canvasLeft + x * metrics.scale) / hostWidth) * 100, 5, 95) : 50,
      startYPixels: clamp(y * metrics.scale, 24, Math.max(24, hostHeight - 24)),
    };
  }

  private processDelivery() {
    const deliveryOccupants = this.sensorTracker.occupants(this.deliveryZone.id);
    for (const entityId of deliveryOccupants) {
      const entity = this.entities.get(entityId);
      if (!entity) continue;
      if (entity.state !== "active") continue;
      const orderIndex = this.orders.findIndex((order) => order.pal.tier === entity.tier.tier);
      if (orderIndex < 0) continue;
      const order = this.orders[orderIndex];
      // A grazing collider is not enough: a point 60% of the way from the
      // centre to the leading edge must remain inside the delivery zone.
      if (!zoneContainsPoint(
        this.deliveryZone,
        entity.body.position.x,
        entity.body.position.y - entity.tier.collisionRadius * 0.6,
      )) {
        this.deliveryContactStartedAt.delete(entityId);
        continue;
      }
      const contactStartedAt = this.deliveryContactStartedAt.get(entityId);
      if (contactStartedAt === undefined) {
        this.deliveryContactStartedAt.set(entityId, this.tick);
        continue;
      }
      if (!isOrderPreviewComplete(this.tick, order.createdAtTick)) continue;
      if (this.tick - contactStartedAt < DELIVERY_CONFIRM_TICKS) continue;
      this.completeOrderWithEntity(entity, orderIndex, false);
      break;
    }

    for (const entityId of this.deliveryContactStartedAt.keys()) {
      const entity = this.entities.get(entityId);
      if (!deliveryOccupants.has(entityId) || !entity || entity.state !== "active") {
        this.deliveryContactStartedAt.delete(entityId);
      }
    }
  }

  private completeOrderWithEntity(entity: PalEntity, orderIndex: number, manual: boolean) {
    const fulfilled = this.orders[orderIndex];
    if (!fulfilled || entity.state !== "active") return;
    const { x, y } = entity.body.position;
    const profile = this.options.getProfile();
    const deliveredReward = orderReward(
      fulfilled.pal,
      fulfilled.rewardMultiplier * entity.rewardMultiplier,
    ) * (fulfilled.doubleReward ? 2 : 1);
    this.ordersCompletedThisRun += 1;
    const updatedProfile = recordTutorialEvent({
      ...profile,
      ordersCompleted: profile.ordersCompleted + 1,
    }, "delivered");
    this.options.onProfile(updatedProfile);
    this.createBurst(x, y, this.sceneDefinition.palette.accent);
    this.deliveryTerminal?.trigger();
    const timeline = deliveryTimeline(this.tick, manual ? 0 : undefined);
    this.beginDeliveryAnimation(entity, timeline);
    this.pendingCoinReward = {
      id: fulfilled.id,
      reward: deliveredReward,
      startAtTick: timeline.coinFlightStartTick,
      endAtTick: timeline.coinFlightEndTick,
    };
    this.recordEvent({ type: "order.completed", tick: this.tick, orderId: fulfilled.id, tier: fulfilled.pal.tier, reward: deliveredReward });
    this.orders.splice(orderIndex, 1);
    this.orderCompletionUntilTick = timeline.coinFlightEndTick;
    this.orderRefreshAnimationUntilTick = timeline.refreshEndTick;
    if (this.ordersCompletedThisRun >= this.sceneDefinition.campaign.targetOrders) {
      this.pendingRunCompletionAtTick = this.orderRefreshAnimationUntilTick;
    }
    this.emitSnapshot();
  }

  private findRescuableOrderEntity() {
    const order = this.orders[0];
    if (!order) return null;
    let oldest: PalEntity | null = null;
    for (const entity of this.entities.values()) {
      if (
        entity.state !== "active"
        || entity.tier.tier !== order.pal.tier
        || !isManualDeliveryReady(this.tick, order.createdAtTick, entity.bornAtTick)
      ) continue;
      if (!oldest || entity.bornAtTick < oldest.bornAtTick) oldest = entity;
    }
    return oldest;
  }

  private beginDeliveryAnimation(entity: PalEntity, timeline: DeliveryTimeline) {
    entity.state = "delivering";
    this.sensorTracker.unregisterEntity(entity.body, entity.id);
    this.pendingDeliveryFlight = {
      id: entity.id,
      pal: entity.tier,
      startXPercent: 50,
      startYPixels: 42,
      startAtTick: timeline.flightStartTick,
      endAtTick: timeline.flightEndTick,
    };
    this.deliveryRemovalTicks.set(entity.id, timeline.flightEndTick);
  }

  private processDeliveryAnimations() {
    const pending = this.pendingDeliveryFlight;
    if (pending && !this.deliveryFlight && this.tick >= pending.startAtTick) {
      const entity = this.entities.get(pending.id);
      if (entity) {
        const hostPosition = this.hostPositionForWorld(entity.body.position.x, entity.body.position.y);
        pending.startXPercent = hostPosition.startXPercent;
        pending.startYPixels = hostPosition.startYPixels;
        entity.view.visible = false;
        this.bodyToEntity.delete(entity.body.id);
        Composite.remove(this.engine.world, entity.body);
      }
      this.deliveryFlight = {
        id: pending.id,
        pal: pending.pal,
        startXPercent: pending.startXPercent,
        startYPixels: pending.startYPixels,
      };
      this.emitSnapshot();
    }
    for (const [entityId, removeAtTick] of this.deliveryRemovalTicks) {
      if (this.tick < removeAtTick) continue;
      const entity = this.entities.get(entityId);
      if (entity) this.removePal(entity);
      this.deliveryRemovalTicks.delete(entityId);
      if (this.deliveryFlight?.id === entityId) this.deliveryFlight = null;
      if (this.pendingDeliveryFlight?.id === entityId) this.pendingDeliveryFlight = null;
      this.emitSnapshot();
    }
    const pendingReward = this.pendingCoinReward;
    if (pendingReward && !this.coinFlight && this.tick >= pendingReward.startAtTick && this.tick < pendingReward.endAtTick) {
      this.coinFlight = { id: pendingReward.id, reward: pendingReward.reward };
      this.emitSnapshot();
    }
    if (pendingReward && this.tick >= pendingReward.endAtTick) this.settlePendingCoinReward();
  }

  private settlePendingCoinReward(emit = true) {
    const pendingReward = this.pendingCoinReward;
    if (!pendingReward) return false;
    const profile = this.options.getProfile();
    this.coinsEarnedThisRun += pendingReward.reward;
    this.options.onProfile(recordEarnedCoins(profile, pendingReward.reward));
    this.pendingCoinReward = null;
    this.coinFlight = null;
    if (emit) this.emitSnapshot();
    return true;
  }

  private processMergeCoinRewards() {
    let changed = false;
    if (this.mergeCoinFlight && this.tick >= this.mergeCoinFlightUntilTick) {
      const profile = this.options.getProfile();
      this.coinsEarnedThisRun += this.mergeCoinFlight.reward;
      this.options.onProfile(recordEarnedCoins(profile, this.mergeCoinFlight.reward));
      this.mergeCoinFlight = null;
      changed = true;
    }
    if (this.startNextMergeCoinFlight()) changed = true;
    if (changed) this.emitSnapshot();
  }

  private startNextMergeCoinFlight() {
    if (this.mergeCoinFlight || this.pendingMergeCoinRewards.length === 0) return false;
    const nextReward = this.pendingMergeCoinRewards.shift();
    if (!nextReward) return false;
    this.mergeCoinFlight = nextReward;
    this.mergeCoinFlightUntilTick = this.tick + (this.options.getProfile().settings.reducedMotion ? 1 : 60);
    return true;
  }

  private settleAllMergeCoinRewards(emit = true) {
    const rewards = [
      ...(this.mergeCoinFlight ? [this.mergeCoinFlight.reward] : []),
      ...this.pendingMergeCoinRewards.map((pending) => pending.reward),
    ];
    const reward = rewards.reduce((sum, value) => sum + value, 0);
    this.mergeCoinFlight = null;
    this.mergeCoinFlightUntilTick = 0;
    this.pendingMergeCoinRewards.length = 0;
    if (reward <= 0) return false;
    const profile = this.options.getProfile();
    this.coinsEarnedThisRun += reward;
    this.options.onProfile(recordEarnedCoins(profile, reward));
    if (emit) this.emitSnapshot();
    return true;
  }

  private finishPendingDeliveryForSave() {
    this.settleAllMergeCoinRewards(false);
    if (!this.pendingCoinReward) return;
    this.settlePendingCoinReward(false);
    for (const entityId of this.deliveryRemovalTicks.keys()) {
      const entity = this.entities.get(entityId);
      if (entity) this.removePal(entity);
    }
    this.deliveryRemovalTicks.clear();
    this.pendingDeliveryFlight = null;
    this.deliveryFlight = null;
    this.orderCompletionUntilTick = 0;
    this.orderRefreshAnimationUntilTick = 0;
    this.pendingRunCompletionAtTick = 0;
    if (this.ordersCompletedThisRun >= this.sceneDefinition.campaign.targetOrders) {
      this.completeRun();
      return;
    }
    this.fillOrderSlots();
    this.emitSnapshot();
  }

  private applyMagnet() {
    if (this.magnetTicks <= 0) return;
    const detectionRange = magnetDetectionRange(this.options.getProfile());
    const entities = this.activeEntityScratch;
    entities.length = 0;
    for (const entity of this.entities.values()) if (entity.state === "active") entities.push(entity);
    for (let i = 0; i < entities.length; i += 1) {
      for (let j = i + 1; j < entities.length; j += 1) {
        const a = entities[i];
        const b = entities[j];
        if (a.tier.tier !== b.tier.tier) continue;
        const delta = Vector.sub(b.body.position, a.body.position);
        const distance = Vector.magnitude(delta);
        if (distance < 20 || distance > detectionRange) continue;
        const unit = Vector.normalise(delta);
        const force = 0.0018 * Math.max(0.2, 1 - distance / Math.max(detectionRange, 1));
        Body.applyForce(a.body, a.body.position, Vector.mult(unit, force * a.body.mass));
        Body.applyForce(b.body, b.body.position, Vector.mult(unit, -force * b.body.mass));
        Sleeping.set(a.body, false);
        Sleeping.set(b.body, false);
      }
    }
  }

  private applyUpdraft() {
    if (this.updraftTicks <= 0) return;
    for (const entity of this.entities.values()) {
      if (entity.state !== "active") continue;
      const centerPull = clamp((WORLD_WIDTH / 2 - entity.body.position.x) / (WORLD_WIDTH / 2), -1, 1);
      Body.applyForce(entity.body, entity.body.position, {
        x: centerPull * 0.000014 * this.updraftStrength * entity.body.mass,
        y: -0.00018 * this.updraftStrength * entity.body.mass,
      });
      Sleeping.set(entity.body, false);
    }
  }

  private applyLauncherSafetyField() {
    const launcherX = this.launcherPoint.x;
    const launcherY = this.launcherPoint.y;
    for (const entity of this.entities.values()) {
      if (entity.state !== "active") continue;
      const force = launcherSafetyForce(
        entity.body.position.x,
        entity.body.position.y,
        entity.tier.collisionRadius,
        entity.body.mass,
        launcherX,
        launcherY,
        entity.sequence,
      );
      if (!force) continue;
      Body.applyForce(entity.body, entity.body.position, force);
      Sleeping.set(entity.body, false);
    }
  }

  private applySceneModifier() {
    const modifier = this.sceneDefinition.modifier;
    const modifierOccupants = this.sensorTracker.occupants(this.modifierZone.id);

    if (modifier.type === "surface-friction") {
      for (const entity of this.entities.values()) entity.body.frictionAir = entity.tier.frictionAir;
      for (const entityId of modifierOccupants) {
        const entity = this.entities.get(entityId);
        if (entity?.state === "active") entity.body.frictionAir = clamp(entity.tier.frictionAir * modifier.strength, 0.008, 0.08);
      }
      return;
    }

    if (modifier.type === "flow-zone") {
      const [directionX, directionY] = modifier.direction ?? [1, 0];
      const tide = Math.sin(this.tick / 95) * 0.35 + 0.65;
      for (const entityId of modifierOccupants) {
        const entity = this.entities.get(entityId);
        if (!entity || entity.state !== "active") continue;
        Body.applyForce(entity.body, entity.body.position, {
          x: directionX * modifier.strength * tide * 0.000035 * entity.body.mass,
          y: directionY * modifier.strength * tide * 0.000035 * entity.body.mass,
        });
        Sleeping.set(entity.body, false);
      }
      return;
    }

    if (modifier.type === "impulse-zone") {
      const interval = modifier.intervalTicks ?? 240;
      if (this.tick === 0 || this.tick % interval !== 0) return;
      let [directionX, directionY] = modifier.direction ?? [0, -1];
      if (modifier.alternateDirection && Math.floor(this.tick / interval) % 2 === 0) {
        directionX *= -1;
        directionY *= -1;
      }
      for (const entityId of modifierOccupants) {
        const entity = this.entities.get(entityId);
        if (!entity || entity.state !== "active") continue;
        Body.applyForce(entity.body, entity.body.position, {
          x: directionX * modifier.strength * 0.012,
          y: directionY * modifier.strength * 0.012,
        });
        Sleeping.set(entity.body, false);
      }
      return;
    }

    if (modifier.type === "reward-zone") {
      for (const entityId of modifierOccupants) {
        const entity = this.entities.get(entityId);
        if (entity?.state === "active") entity.rewardMultiplier = Math.max(entity.rewardMultiplier, modifier.strength);
      }
    }
  }

  private chooseNextPal() {
    this.nextPal = chooseSpawnTier(this.route.tiers, this.rng.next(), this.highestTier);
  }

  private generateOrders() {
    this.orders = [];
    this.fillOrderSlots();
  }

  private fillOrderSlots() {
    if (this.orders.length === 0 && this.ordersCompletedThisRun < this.sceneDefinition.campaign.targetOrders) {
      this.orders.push(this.generateOrder());
    }
    if (this.orders.length > 1) this.orders.length = 1;
  }

  private generateOrder(): ActiveOrder {
    const targetTier = Math.min(this.route.tiers.length, this.orderTierPlan[this.ordersCompletedThisRun] ?? this.route.tiers.length);
    const pal = this.routeIndex.tierByNumber.get(targetTier) ?? this.route.tiers[this.route.tiers.length - 1];
    const profile = this.options.getProfile();
    const rolledDoubleReward = isDoubleOrderRoll(this.rng.next(), doubleOrderChance(profile));
    const doubleReward = this.forceDoubleOrders || rolledDoubleReward;
    const rewardMultiplier = this.route.rewardMultiplier * orderRewardMultiplier(profile);
    const baseReward = orderReward(pal, rewardMultiplier);
    return {
      id: `order-${this.tick}-${++this.idCounter}`,
      pal,
      createdAtTick: this.tick,
      baseReward,
      rewardMultiplier,
      rolledDoubleReward,
      reward: baseReward * (doubleReward ? 2 : 1),
      doubleReward,
    };
  }

  private completeRun() {
    this.settleAllMergeCoinRewards(false);
    const profile = this.options.getProfile();
    const firstCompletion = !profile.completedSceneIds.includes(this.sceneDefinition.id);
    const completionReward = firstCompletion
      ? this.sceneDefinition.campaign.firstCompletionCoins
      : this.sceneDefinition.campaign.repeatCompletionCoins;
    this.coinsEarnedThisRun += completionReward;
    this.options.onProfile({
      ...recordEarnedCoins(profile, completionReward),
      routesCompleted: profile.routesCompleted.includes(this.route.id)
        ? profile.routesCompleted
        : [...profile.routesCompleted, this.route.id],
      completedSceneIds: firstCompletion
        ? [...profile.completedSceneIds, this.sceneDefinition.id]
        : profile.completedSceneIds,
    });
    this.recordEvent({ type: "run.completed", tick: this.tick, routeId: this.route.id, elapsedTicks: this.tick });
    this.options.runRepository.clear();
    this.runPhase.complete();
    this.emitSnapshot();
    this.options.onComplete();
  }

  private rewardForOrder(pal: PalTier) {
    return orderReward(pal, this.route.rewardMultiplier * orderRewardMultiplier(this.options.getProfile()));
  }

  private persistRun() {
    // Order completion intentionally leaves the list empty for a few frames
    // while the fly-to-order animation plays. That transient UI state is not
    // a valid resumable save; persist as soon as the replacement order exists.
    if (this.disposed || this.runPhase.phase === "completed" || !hasPersistableOrders(this.orders)) return;
    this.options.runRepository.save({
      schemaVersion: 6,
      contentVersion: this.options.contentVersion,
      sceneId: this.sceneDefinition.id,
      layoutVariantId: this.layout.id,
      routeId: this.route.id,
      rngState: this.rng.getState(),
      tick: this.tick,
      nextTier: this.nextPal.tier,
      // DEV forced-double mode is intentionally ephemeral and must not turn
      // into a naturally rolled double order after loading the save again.
      orders: this.orders.map((order) => ({
        tier: order.pal.tier,
        reward: order.baseReward * (order.rolledDoubleReward ? 2 : 1),
        rewardMultiplier: order.rewardMultiplier,
        doubleReward: order.rolledDoubleReward,
        ageTicks: Math.max(0, this.tick - order.createdAtTick),
      })),
      highestTier: this.highestTier,
      ordersCompletedThisRun: this.ordersCompletedThisRun,
      coinsEarnedThisRun: this.coinsEarnedThisRun,
      mergeCounts: this.mergeCounts,
      throwCooldownTicks: this.throwCooldownTicks,
      magnetCooldownTicks: this.magnetCooldownTicks,
      shakeCooldownTicks: this.updraftCooldownTicks,
      entities: [...this.entities.values()].filter((entity) => entity.state === "active").map((entity) => ({
        tier: entity.tier.tier,
        x: entity.body.position.x,
        y: entity.body.position.y,
        velocityX: entity.body.velocity.x,
        velocityY: entity.body.velocity.y,
        angle: entity.body.angle,
        angularVelocity: entity.body.angularVelocity,
        rewardMultiplier: entity.rewardMultiplier,
        ageTicks: Math.max(0, this.tick - entity.bornAtTick),
      })),
      updatedAt: Date.now(),
    });
  }

  private restoreRun() {
    const run = this.restorableRun;
    if (!run) return false;
    const nextPal = this.routeIndex.tierByNumber.get(run.nextTier);
    const restoreTutorialFirstOrder = this.sceneDefinition.campaign.kind === "mainline"
      && this.sceneDefinition.campaign.order === 1
      && run.ordersCompletedThisRun === 0;
    const savedOrders = run.orders
      .map((order) => {
        const tier = restoreTutorialFirstOrder ? 3 : order.tier;
        return { saved: order, pal: this.routeIndex.tierByNumber.get(tier) };
      })
      .filter((entry): entry is { saved: RunSave["orders"][number]; pal: PalTier } => Boolean(entry.pal));
    if (!nextPal || savedOrders.length === 0) return false;

    this.rng = xorshift32(run.rngState);
    this.tick = run.tick;
    this.highestTier = run.highestTier;
    this.ordersCompletedThisRun = run.ordersCompletedThisRun;
    this.coinsEarnedThisRun = run.coinsEarnedThisRun;
    this.mergeCounts = { ...run.mergeCounts };
    this.throwCooldownTicks = run.throwCooldownTicks;
    this.nextPal = nextPal;
    this.magnetCooldownTicks = run.magnetCooldownTicks;
    this.updraftCooldownTicks = run.shakeCooldownTicks;
    this.orders = savedOrders.map(({ pal, saved }, index) => {
      const savedReward = restoreTutorialFirstOrder
        ? this.rewardForOrder(pal) * (saved.doubleReward ? 2 : 1)
        : saved.reward > 0 ? saved.reward : this.rewardForOrder(pal);
      const baseReward = saved.doubleReward ? savedReward / 2 : savedReward;
      const rewardMultiplier = restoreTutorialFirstOrder
        ? this.route.rewardMultiplier * orderRewardMultiplier(this.options.getProfile())
        : saved.rewardMultiplier;
      const doubleReward = this.forceDoubleOrders || saved.doubleReward;
      return {
        id: `order-restored-${index}`,
        pal,
        createdAtTick: Math.max(0, this.tick - Math.min(this.tick, saved.ageTicks)),
        baseReward,
        rewardMultiplier,
        rolledDoubleReward: saved.doubleReward,
        reward: baseReward * (doubleReward ? 2 : 1),
        doubleReward,
      };
    });
    this.fillOrderSlots();
    for (const saved of run.entities) {
      const tier = this.routeIndex.tierByNumber.get(saved.tier);
      if (!tier) continue;
      const entity = this.spawnPal(
        tier,
        { x: saved.x, y: saved.y },
        { x: saved.velocityX, y: saved.velocityY },
        saved.rewardMultiplier,
      );
      Body.setAngle(entity.body, saved.angle);
      Body.setAngularVelocity(entity.body, saved.angularVelocity);
      entity.bornAtTick = Math.max(0, this.tick - Math.min(this.tick, saved.ageTicks));
    }
    return true;
  }

  private emitSnapshot() {
    let sleepingBodies = 0;
    for (const entity of this.entities.values()) if (entity.body.isSleeping) sleepingBodies += 1;
    this.options.onSnapshot({
      nextPal: this.nextPal,
      orders: this.orders,
      highestTier: this.highestTier,
      entityCount: this.entities.size,
      combo: this.combo,
      overload: clamp(this.overloadTicks / 240, 0, 1),
      magnetCooldown: Math.ceil(this.magnetCooldownTicks / 60),
      updraftCooldown: Math.ceil(this.updraftCooldownTicks / 60),
      orderRescueAvailable: this.findRescuableOrderEntity() !== null,
      throwCooldown: this.throwCooldownTicks / 60,
      throwCooldownTotal: launcherCooldownTicks(this.options.getProfile()) / 60,
      orderTransition: this.orderCompletionUntilTick > this.tick
        ? "completing"
        : this.orderRefreshAnimationUntilTick > this.tick ? "refreshing" : "idle",
      deliveryFlight: this.deliveryFlight,
      coinFlight: this.coinFlight,
      mergeCoinFlight: this.mergeCoinFlight,
      mergeSticker: this.mergeSticker,
      ordersCompletedThisRun: this.ordersCompletedThisRun,
      targetOrders: this.sceneDefinition.campaign.targetOrders,
      completionSummary: {
        mergeCounts: { ...this.mergeCounts },
        ordersCompleted: this.ordersCompletedThisRun,
        coinsEarned: this.coinsEarnedThisRun,
      },
      debug: {
        fps: Math.round(this.smoothedFps),
        tick: this.tick,
        physicsMs: Number(this.physicsMs.toFixed(2)),
        activeBodies: this.entities.size + this.balls.size,
        sleepingBodies,
        mergeQueue: this.mergeCandidates.length,
        drawCalls: this.drawCalls,
        triangles: this.triangles,
        rngState: this.rng.getState(),
        contentVersion: this.options.contentVersion,
        routeId: this.route.id,
        layoutId: this.layout.id,
        eventCount: this.eventJournal.size,
        recentEvent: this.lastDomainEvent,
        textureSource: this.textureSource,
      },
    });
  }

  private syncViews() {
    for (const entity of this.entities.values()) {
      const point = this.toScene(entity.body.position.x, entity.body.position.y);
      entity.view.position.x = point.x;
      entity.view.position.y = point.y;
      entity.view.rotation.z = -entity.body.angle;
    }
    for (const ball of this.balls.values()) {
      const point = this.toScene(ball.body.position.x, ball.body.position.y);
      ball.view.position.x = point.x;
      ball.view.position.y = point.y;
      ball.view.rotation.z = -ball.body.angle;
    }
    this.launcher.rotation.z += 0.0018;
  }

  private updateAimLine() {
    const targetY = Math.min(this.aimPoint.y, this.launcherPoint.y - 60);
    const positions = this.aimLine.geometry.attributes.position;
    const guideEnd = pointAtFixedDistance(
      this.launcherPoint,
      { x: this.aimPoint.x, y: targetY },
      aimGuideLengthForArena(this.arenaHeight),
    );
    const target = this.toScene(guideEnd.x, guideEnd.y);
    const launcher = this.toScene(this.launcherPoint.x, this.launcherPoint.y);
    positions.setXYZ(0, launcher.x, launcher.y, 0);
    positions.setXYZ(1, target.x, target.y, 0);
    positions.needsUpdate = true;
    this.aimLine.computeLineDistances();
    this.aimLine.visible = true;
  }

  private createBurst(x: number, y: number, color: string) {
    const mesh = new THREE.Mesh(
      this.burstGeometry,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, side: THREE.DoubleSide }),
    );
    mesh.position.copy(this.toScene(x, y));
    mesh.position.z = 8;
    this.scene.add(mesh);
    this.bursts.push({ mesh, age: 0, duration: 460, startScale: 1, endScale: 4.2, initialOpacity: 0.92 });
  }

  private createMagnetPulse() {
    const range = magnetDetectionRange(this.options.getProfile());
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(36, 48, 64),
      new THREE.MeshBasicMaterial({ color: 0x8fffe7, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
    );
    mesh.position.copy(this.toScene(WORLD_WIDTH / 2, this.arenaHeight / 2));
    mesh.position.z = 9;
    this.scene.add(mesh);
    this.bursts.push({
      mesh,
      age: 0,
      duration: 720,
      startScale: 0.55,
      endScale: Math.max(3.2, Math.min(15, range / 42)),
      initialOpacity: 0.9,
    });
  }

  private createUpdraftPulse() {
    for (const [index, pulse] of updraftPulseSpecs().entries()) {
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(pulse.innerRadius, pulse.outerRadius, 64),
        new THREE.MeshBasicMaterial({ color: pulse.color, transparent: true, opacity: pulse.initialOpacity, side: THREE.DoubleSide }),
      );
      mesh.position.copy(this.toScene(this.launcherPoint.x, this.launcherPoint.y - 90));
      mesh.position.z = 10 + index * 0.01;
      this.scene.add(mesh);
      this.bursts.push({
        mesh,
        age: 0,
        duration: pulse.duration,
        startScale: pulse.startScale,
        endScale: pulse.endScale,
        initialOpacity: pulse.initialOpacity,
      });
    }
  }

  private updateBursts(delta: number) {
    for (let i = this.bursts.length - 1; i >= 0; i -= 1) {
      const burst = this.bursts[i];
      burst.age += delta;
      const progress = clamp(burst.age / burst.duration, 0, 1);
      const scale = burst.startScale + (burst.endScale - burst.startScale) * progress;
      burst.mesh.scale.setScalar(scale);
      burst.mesh.material.opacity = burst.initialOpacity * (1 - progress);
      if (progress < 1) continue;
      this.scene.remove(burst.mesh);
      burst.mesh.material.dispose();
      this.bursts.splice(i, 1);
    }
  }

  private getTierTexture(tier: PalTier) {
    if (this.atlasTexture && this.atlasEntries.has(tier.palId)) return this.atlasTexture;
    const external = this.externalTextures.get(tier.palId);
    if (external) return external;
    const cached = this.tierTextures.get(tier.tier);
    if (cached) return cached;
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D context unavailable");
    context.translate(128, 128);

    context.fillStyle = "rgba(24, 53, 40, 0.2)";
    context.beginPath();
    context.ellipse(3, 89, 78, 20, 0, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = tier.accent;
    if (tier.tier >= 4) {
      context.beginPath();
      context.moveTo(-62, -60);
      context.lineTo(-112, -102);
      context.lineTo(-82, -8);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(62, -60);
      context.lineTo(112, -102);
      context.lineTo(82, -8);
      context.closePath();
      context.fill();
    } else {
      context.beginPath();
      context.moveTo(-58, -64);
      context.lineTo(-76, -118);
      context.lineTo(-28, -78);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(58, -64);
      context.lineTo(76, -118);
      context.lineTo(28, -78);
      context.closePath();
      context.fill();
    }

    const gradient = context.createRadialGradient(-30, -38, 8, 0, 0, 106);
    gradient.addColorStop(0, "#fff7df");
    gradient.addColorStop(0.22, tier.color);
    gradient.addColorStop(1, tier.accent);
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(0, 0, 96, 0, Math.PI * 2);
    context.fill();

    context.lineWidth = 8;
    context.strokeStyle = "rgba(28, 48, 37, 0.78)";
    context.stroke();
    context.fillStyle = "#1f3d35";
    context.beginPath();
    context.ellipse(-31, -15, 9, 15, 0, 0, Math.PI * 2);
    context.ellipse(31, -15, 9, 15, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#1f3d35";
    context.lineWidth = 6;
    context.beginPath();
    context.arc(0, 13, 24, 0.18 * Math.PI, 0.82 * Math.PI);
    context.stroke();

    context.fillStyle = "rgba(248, 241, 217, 0.94)";
    context.beginPath();
    context.roundRect(-78, 48, 156, 45, 19);
    context.fill();
    context.fillStyle = "#244536";
    context.font = "700 25px serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(tier.displayName, 0, 70);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    this.tierTextures.set(tier.tier, texture);
    return texture;
  }

  private async hydrateAssetTextures() {
    const loader = new THREE.TextureLoader();
    const [manifest, atlasManifest] = await Promise.all([
      loadAssetManifest(),
      loadTextureAtlasManifest(),
    ]);
    if (this.disposed) return;

    if (atlasManifest) {
      try {
        const variant = selectTextureAtlasVariant(atlasManifest, window.devicePixelRatio);
        const texture = await loader.loadAsync(versionedAssetUrl(variant.url, variant.contentHash));
        if (this.disposed) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        this.atlasTexture = texture;
        this.atlasEntries = indexTextureAtlasEntries(atlasManifest.entries);
        this.textureSource = `atlas:${variant.id}`;
        for (const tier of this.route.tiers) {
          const atlasEntry = this.atlasEntries.get(tier.palId);
          if (atlasEntry) this.palVisualPool.update(tier.palId, texture, atlasEntry);
        }
      } catch {
        // The per-species Manifest and generated textures remain fallback layers.
      }
    }

    if (!manifest || this.disposed) {
      if (!this.disposed) {
        if (!this.atlasTexture) this.textureSource = "generated";
        this.emitSnapshot();
      }
      return;
    }
    const entries = new Map(manifest.entries.map((entry) => [entry.speciesId, entry]));
    let individualLoads = 0;

    await Promise.all(this.route.tiers.map(async (tier) => {
      const entry = entries.get(tier.palId);
      const textureUrl = entry?.texture
        ? versionedAssetUrl(entry.texture.url, entry.contentHash)
        : undefined;
      if (!textureUrl || this.atlasEntries.has(tier.palId) || this.externalTextures.has(tier.palId)) return;
      try {
        const texture = await loader.loadAsync(textureUrl);
        if (this.disposed) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        this.externalTextures.set(tier.palId, texture);
        individualLoads += 1;
        this.palVisualPool.update(tier.palId, texture);
      } catch {
        // Program-generated textures remain the safe runtime fallback.
      }
    }));
    if (individualLoads > 0) {
      this.textureSource = this.atlasTexture ? `${this.textureSource}+fallback` : "individual";
    } else if (!this.atlasTexture) {
      this.textureSource = "generated";
    }
    this.emitSnapshot();
  }

  private pointerToWorld(event: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const point = pointerToWorldPoint(event.clientX, event.clientY, rect, this.arenaHeight);
    return new THREE.Vector2(point.x, point.y);
  }

  private toScene(x: number, y: number) {
    return new THREE.Vector3(x - WORLD_WIDTH / 2, WORLD_HEIGHT / 2 - y, 0);
  }

  private measureArena(): ResponsiveArenaMetrics {
    return responsiveArenaMetrics(this.host.clientWidth, this.host.clientHeight);
  }

  private measureLauncherDockAnchor() {
    const launcherCore = this.host.parentElement?.querySelector<HTMLElement>(".launcher-core");
    if (!launcherCore) return undefined;
    const hostRect = this.host.getBoundingClientRect();
    const launcherRect = launcherCore.getBoundingClientRect();
    if (hostRect.width <= 0 || hostRect.height <= 0 || launcherRect.height <= 0) return undefined;
    return {
      centerX: (
        launcherRect.left
        + launcherRect.width / 2
        - hostRect.left
      ) * (this.host.clientWidth / hostRect.width),
      centerY: (
        launcherRect.top
        + launcherRect.height / 2
        - hostRect.top
      ) * (this.host.clientHeight / hostRect.height),
      diameter: launcherRect.width * (this.host.clientWidth / hostRect.width),
    };
  }

  private updateLauncherView(
    metrics = this.measureArena(),
    launcherDiameter = this.measureLauncherDockAnchor()?.diameter,
  ) {
    if (!this.launcher) return;
    const visualDiameter = launcherVisualDiameterForDock(launcherDiameter ?? 72);
    const visualScale = visualDiameter / (92 * metrics.scale);
    this.launcher.position.copy(this.toScene(this.launcherPoint.x, this.launcherPoint.y));
    this.launcher.scale.setScalar(visualScale);
  }

  private resize() {
    // clientWidth/clientHeight stay in layout CSS pixels. getBoundingClientRect()
    // is used only to align the DOM launcher through the desktop shell's zoom.
    const metrics = this.measureArena();
    const launcherAnchor = this.measureLauncherDockAnchor();
    const nextLauncherX = launcherWorldX(
      metrics,
      this.host.clientWidth,
      launcherAnchor?.centerX,
      this.layout.launcher.x,
    );
    const nextLauncherY = launcherWorldY(metrics, launcherAnchor?.centerY);
    const heightChanged = Math.abs(metrics.worldHeight - this.arenaHeight) > 0.5;
    const launcherDeltaX = nextLauncherX - this.launcherPoint.x;
    const launcherDeltaY = nextLauncherY - this.launcherPoint.y;

    this.arenaHeight = metrics.worldHeight;
    this.launcherPoint.set(nextLauncherX, nextLauncherY);
    this.aimPoint.x += launcherDeltaX;
    this.aimPoint.y += launcherDeltaY;
    this.camera.bottom = WORLD_HEIGHT / 2 - this.arenaHeight;
    this.camera.updateProjectionMatrix();

    if (this.leftWall) this.updateWorldBounds();
    if (this.ground) this.updateArenaSceneBounds();
    if (heightChanged && this.sceneVisuals) this.refreshSceneVisuals();
    if (this.launcher) this.updateLauncherView(metrics, launcherAnchor?.diameter);

    const width = Math.max(1, Math.floor(metrics.canvasWidth));
    const height = Math.max(1, Math.floor(metrics.canvasHeight));
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = `${width}px`;
    this.renderer.domElement.style.height = `${height}px`;
  }
}
