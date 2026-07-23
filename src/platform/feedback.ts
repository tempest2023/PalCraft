import type { PlayerSettings } from "../persistence/profile";
import type { GameEvent } from "../game/domain";
import type { FeedbackCue } from "../game/ports";

const AUDIO_ROOT = "/assets/audio";

type CueAudioConfig = { file: string; revision?: string; volume: number; vibration?: number };

const cueConfig: Record<FeedbackCue, CueAudioConfig> = {
  throw: { file: "throw.mp3", revision: "3f7c29f04ca4", volume: 0.36, vibration: 12 },
  open: { file: "open.mp3", revision: "81553a17a3c7", volume: 0.3, vibration: 18 },
  merge: { file: "merge.mp3", revision: "e224692b3f96", volume: 0.34, vibration: 28 },
  "merge-good": { file: "merge-good.mp3", volume: 0.44, vibration: 34 },
  "merge-amazing": { file: "merge-amazing.mp3", volume: 0.48, vibration: 45 },
  "merge-unbelievable": { file: "merge-unbelievable.mp3", volume: 0.5, vibration: 60 },
  order: { file: "order.mp3", volume: 0.42, vibration: 34 },
  skill: { file: "skill.mp3", volume: 0.36, vibration: 24 },
  complete: { file: "complete.mp3", volume: 0.48, vibration: 55 },
  error: { file: "error.mp3", volume: 0.34, vibration: 20 },
};

const musicConfig = {
  // Keep both loops near -18 LUFS at full in-app volume. The sources differ by
  // about 14 dB, so they need separate gains before the player's multiplier.
  // Their measured true peaks still retain at least 2.5 dB of headroom.
  menu: { file: "menu-meadow.mp3", volume: 1.7 },
  game: { file: "game-upbeat.mp3", volume: 0.34 },
} as const;

export type BackgroundMusicMode = keyof typeof musicConfig | "off";

export function backgroundMusicGain(
  mode: Exclude<BackgroundMusicMode, "off">,
  playerVolume: number,
) {
  return musicConfig[mode].volume * Math.max(0, Math.min(1, playerVolume));
}

export type AudioLifecycleAction = "none" | "resume" | "suspend";

export function audioLifecycleAction(
  appIsActive: boolean,
  contextState: AudioContextState,
): AudioLifecycleAction {
  if (contextState === "closed") return "none";
  if (appIsActive) return contextState === "suspended" ? "resume" : "none";
  return contextState === "running" ? "suspend" : "none";
}

let audioContext: AudioContext | null = null;
const rawAudioData = new Map<string, Promise<ArrayBuffer | null>>();
const decodedBuffers = new Map<string, Promise<AudioBuffer | null>>();
let desiredMusic: BackgroundMusicMode = "off";
let desiredMusicVolume = 1;
let currentMusicMode: Exclude<BackgroundMusicMode, "off"> | null = null;
let currentMusicSource: AudioBufferSourceNode | null = null;
let currentMusicGain: GainNode | null = null;
let musicRevision = 0;
let appAudioActive = true;
let lifecycleListenersInstalled = false;
let lifecycleTransition = Promise.resolve();

async function applyAudioLifecycle() {
  const context = audioContext;
  if (!context) return;

  const action = audioLifecycleAction(appAudioActive, context.state);
  try {
    if (action === "suspend") await context.suspend();
    if (action === "resume") await context.resume();
  } catch {
    return;
  }

  if (appAudioActive && context.state === "running") await syncBackgroundMusic();
}

function setAppAudioActive(active: boolean) {
  appAudioActive = active;
  lifecycleTransition = lifecycleTransition
    .then(applyAudioLifecycle, applyAudioLifecycle);
}

function installAudioLifecycleListeners() {
  if (
    lifecycleListenersInstalled
    || typeof document === "undefined"
    || typeof window === "undefined"
  ) return;
  lifecycleListenersInstalled = true;
  appAudioActive = document.visibilityState !== "hidden";

  document.addEventListener("visibilitychange", () => {
    setAppAudioActive(document.visibilityState !== "hidden");
  });
  window.addEventListener("blur", () => setAppAudioActive(false));
  window.addEventListener("focus", () => setAppAudioActive(true));
  window.addEventListener("pagehide", () => setAppAudioActive(false));
  window.addEventListener("pageshow", () => {
    setAppAudioActive(document.visibilityState !== "hidden");
  });
}

function getAudioContext() {
  if (typeof window === "undefined") return null;
  installAudioLifecycleListeners();
  const AudioContextConstructor = window.AudioContext
    ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextConstructor) return null;
  audioContext ??= new AudioContextConstructor({ latencyHint: "interactive" });
  return audioContext;
}

function fetchAudioData(path: string) {
  const cached = rawAudioData.get(path);
  if (cached) return cached;
  const request = fetch(path, { cache: "no-store" })
    .then((response) => {
      if (!response.ok) throw new Error(`Audio request failed: ${response.status}`);
      return response.arrayBuffer();
    })
    .catch(() => null);
  rawAudioData.set(path, request);
  return request;
}

function loadAudioBuffer(path: string) {
  const cached = decodedBuffers.get(path);
  if (cached) return cached;
  const context = audioContext;
  if (!context) return Promise.resolve(null);
  const request = fetchAudioData(path)
    .then((data) => data ? context.decodeAudioData(data.slice(0)) : null)
    .catch(() => null);
  decodedBuffers.set(path, request);
  return request;
}

function audioAssetPath(folder: "music" | "sfx", file: string, revision?: string) {
  const path = `${AUDIO_ROOT}/${folder}/${file}`;
  return revision ? `${path}?v=${revision}` : path;
}

function stopMusicSource() {
  if (currentMusicSource) {
    try {
      currentMusicSource.stop();
    } catch {
      // A source that already ended can be safely discarded.
    }
    currentMusicSource.disconnect();
  }
  currentMusicGain?.disconnect();
  currentMusicSource = null;
  currentMusicGain = null;
  currentMusicMode = null;
}

async function syncBackgroundMusic() {
  const revision = ++musicRevision;
  if (desiredMusic === "off") {
    stopMusicSource();
    return;
  }
  const requestedMode = desiredMusic;
  const context = audioContext;
  if (!context || context.state !== "running") return;
  const config = musicConfig[requestedMode];
  if (currentMusicMode === requestedMode && currentMusicSource && currentMusicGain) {
    currentMusicGain.gain.setValueAtTime(
      backgroundMusicGain(requestedMode, desiredMusicVolume),
      context.currentTime,
    );
    return;
  }
  const path = audioAssetPath("music", config.file);
  const buffer = await loadAudioBuffer(path);
  if (!buffer || revision !== musicRevision || desiredMusic !== requestedMode) return;

  stopMusicSource();
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = buffer;
  source.loop = true;
  gain.gain.value = backgroundMusicGain(requestedMode, desiredMusicVolume);
  source.connect(gain).connect(context.destination);
  source.start();
  currentMusicSource = source;
  currentMusicGain = gain;
  currentMusicMode = requestedMode;
}

async function playSound(cue: FeedbackCue) {
  const context = audioContext;
  if (!context || context.state !== "running") return;
  const config = cueConfig[cue];
  const path = audioAssetPath("sfx", config.file, config.revision);
  const buffer = await loadAudioBuffer(path);
  if (!buffer) return;
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = buffer;
  gain.gain.value = config.volume;
  source.connect(gain).connect(context.destination);
  source.addEventListener("ended", () => {
    source.disconnect();
    gain.disconnect();
  }, { once: true });
  source.start();
}

export function preloadFeedbackAudio() {
  const paths = [
    ...Object.values(cueConfig).map((config) => audioAssetPath("sfx", config.file, config.revision)),
    ...Object.values(musicConfig).map((config) => audioAssetPath("music", config.file)),
  ];
  return Promise.all(paths.map((path) => fetchAudioData(path)));
}

export function isAudioUnlocked() {
  return appAudioActive && audioContext?.state === "running";
}

export async function unlockAudio() {
  const context = getAudioContext();
  if (!context || !appAudioActive) return false;
  try {
    if (context.state !== "running") await context.resume();
  } catch {
    return false;
  }
  if (context.state !== "running") return false;
  await syncBackgroundMusic();
  return true;
}

export function setBackgroundMusic(mode: BackgroundMusicMode, settings: PlayerSettings) {
  desiredMusic = settings.soundEnabled ? mode : "off";
  desiredMusicVolume = Math.max(0, Math.min(1, settings.musicVolume));
  void syncBackgroundMusic();
}

export function stopBackgroundMusic() {
  desiredMusic = "off";
  musicRevision += 1;
  stopMusicSource();
}

export function emitFeedback(cue: FeedbackCue, settings: PlayerSettings) {
  if (settings.soundEnabled) void playSound(cue);
  if (settings.hapticsEnabled && typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(cueConfig[cue].vibration ?? 12);
  }
}

export function feedbackCueForEvent(event: GameEvent): FeedbackCue | null {
  switch (event.type) {
    case "ball.thrown": return "throw";
    case "pal.spawned": return "open";
    case "pal.merged":
      if (event.toTier >= 7) return "merge-unbelievable";
      if (event.toTier === 6) return "merge-amazing";
      if (event.toTier === 5) return "merge-good";
      return "merge";
    case "order.completed": return "order";
    case "skill.used":
    case "next.rerolled": return "skill";
    case "board.overloaded": return "error";
    case "run.completed": return "complete";
    case "session.started": return null;
  }
}
