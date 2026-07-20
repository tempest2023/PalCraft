import type { PlayerSettings } from "../persistence/profile";
import type { GameEvent } from "../game/domain";
import type { FeedbackCue } from "../game/ports";

const AUDIO_ROOT = "/assets/audio";

type CueAudioConfig = { file: string; revision?: string; volume: number; vibration?: number };

const cueConfig: Record<FeedbackCue, CueAudioConfig> = {
  throw: { file: "throw.ogg", revision: "692ee3a6f182", volume: 0.36, vibration: 12 },
  open: { file: "open.ogg", revision: "5069e3571a77", volume: 0.3, vibration: 18 },
  merge: { file: "merge.ogg", volume: 0.38, vibration: 28 },
  "merge-good": { file: "merge-good.ogg", volume: 0.44, vibration: 34 },
  "merge-amazing": { file: "merge-amazing.ogg", volume: 0.48, vibration: 45 },
  "merge-unbelievable": { file: "merge-unbelievable.ogg", volume: 0.5, vibration: 60 },
  order: { file: "order.ogg", volume: 0.42, vibration: 34 },
  skill: { file: "skill.ogg", volume: 0.36, vibration: 24 },
  complete: { file: "complete.ogg", volume: 0.48, vibration: 55 },
  error: { file: "error.ogg", volume: 0.34, vibration: 20 },
};

const musicConfig = {
  menu: { file: "menu-meadow.ogg", volume: 0.11 },
  game: { file: "game-upbeat.ogg", volume: 0.17 },
} as const;

export type BackgroundMusicMode = keyof typeof musicConfig | "off";

let audioContext: AudioContext | null = null;
const decodedBuffers = new Map<string, Promise<AudioBuffer | null>>();
let desiredMusic: BackgroundMusicMode = "off";
let currentMusicMode: Exclude<BackgroundMusicMode, "off"> | null = null;
let currentMusicSource: AudioBufferSourceNode | null = null;
let currentMusicGain: GainNode | null = null;
let musicRevision = 0;
let unlockListenerInstalled = false;

function getAudioContext() {
  if (typeof window === "undefined") return null;
  const AudioContextConstructor = window.AudioContext
    ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextConstructor) return null;
  audioContext ??= new AudioContextConstructor({ latencyHint: "interactive" });
  return audioContext;
}

function loadAudioBuffer(path: string) {
  const cached = decodedBuffers.get(path);
  if (cached) return cached;
  const context = getAudioContext();
  if (!context) return Promise.resolve(null);
  const request = fetch(path, { cache: "no-store" })
    .then((response) => {
      if (!response.ok) throw new Error(`Audio request failed: ${response.status}`);
      return response.arrayBuffer();
    })
    .then((data) => context.decodeAudioData(data))
    .catch(() => null);
  decodedBuffers.set(path, request);
  return request;
}

function audioAssetPath(folder: "music" | "sfx", file: string, revision?: string) {
  const path = `${AUDIO_ROOT}/${folder}/${file}`;
  return revision ? `${path}?v=${revision}` : path;
}

function installAudioUnlockListener() {
  if (unlockListenerInstalled || typeof document === "undefined") return;
  unlockListenerInstalled = true;
  document.addEventListener("pointerdown", () => {
    unlockListenerInstalled = false;
    const context = getAudioContext();
    if (context?.state === "suspended") void context.resume();
    void syncBackgroundMusic();
  }, { capture: true, once: true });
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
  if (currentMusicMode === desiredMusic && currentMusicSource) return;
  const context = getAudioContext();
  if (!context) return;
  const config = musicConfig[requestedMode];
  const path = audioAssetPath("music", config.file);
  const buffer = await loadAudioBuffer(path);
  if (!buffer || revision !== musicRevision || desiredMusic !== requestedMode) return;

  stopMusicSource();
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = buffer;
  source.loop = true;
  gain.gain.value = config.volume;
  source.connect(gain).connect(context.destination);
  source.start();
  currentMusicSource = source;
  currentMusicGain = gain;
  currentMusicMode = requestedMode;
  if (context.state === "suspended") installAudioUnlockListener();
}

async function playSound(cue: FeedbackCue) {
  const context = getAudioContext();
  if (!context) return;
  const config = cueConfig[cue];
  const path = audioAssetPath("sfx", config.file, config.revision);
  const buffer = await loadAudioBuffer(path);
  if (!buffer) return;
  if (context.state === "suspended") {
    installAudioUnlockListener();
    return;
  }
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
  if (!getAudioContext()) return Promise.resolve([]);
  const paths = [
    ...Object.values(cueConfig).map((config) => audioAssetPath("sfx", config.file, config.revision)),
    ...Object.values(musicConfig).map((config) => audioAssetPath("music", config.file)),
  ];
  installAudioUnlockListener();
  return Promise.all(paths.map((path) => loadAudioBuffer(path)));
}

export function setBackgroundMusic(mode: BackgroundMusicMode, settings: PlayerSettings) {
  desiredMusic = settings.soundEnabled ? mode : "off";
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
