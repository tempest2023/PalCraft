import type { PlayerSettings } from "../persistence/profile";
import type { GameEvent } from "../game/domain";
import type { FeedbackCue } from "../game/ports";

const AUDIO_ROOT = "/assets/audio";

type CueAudioConfig = { file: string; revision?: string; volume: number; vibration?: number };

const cueConfig: Record<FeedbackCue, CueAudioConfig> = {
  throw: { file: "throw.ogg", revision: "692ee3a6f182", volume: 0.36, vibration: 12 },
  open: { file: "open.ogg", revision: "5069e3571a77", volume: 0.3, vibration: 18 },
  merge: { file: "merge.ogg", revision: "183eebee20eb", volume: 0.34, vibration: 28 },
  "merge-good": { file: "merge-good.ogg", volume: 0.44, vibration: 34 },
  "merge-amazing": { file: "merge-amazing.ogg", volume: 0.48, vibration: 45 },
  "merge-unbelievable": { file: "merge-unbelievable.ogg", volume: 0.5, vibration: 60 },
  order: { file: "order.ogg", volume: 0.42, vibration: 34 },
  skill: { file: "skill.ogg", volume: 0.36, vibration: 24 },
  complete: { file: "complete.ogg", volume: 0.48, vibration: 55 },
  error: { file: "error.ogg", volume: 0.34, vibration: 20 },
};

const musicConfig = {
  // The meadow source averages about 14 dB quieter than the game loop, so it
  // needs a higher track gain before the player's volume multiplier is applied.
  menu: { file: "menu-meadow.ogg", volume: 0.85 },
  game: { file: "game-upbeat.ogg", volume: 0.17 },
} as const;

export type BackgroundMusicMode = keyof typeof musicConfig | "off";

let audioContext: AudioContext | null = null;
const rawAudioData = new Map<string, Promise<ArrayBuffer | null>>();
const decodedBuffers = new Map<string, Promise<AudioBuffer | null>>();
let desiredMusic: BackgroundMusicMode = "off";
let desiredMusicVolume = 1;
let currentMusicMode: Exclude<BackgroundMusicMode, "off"> | null = null;
let currentMusicSource: AudioBufferSourceNode | null = null;
let currentMusicGain: GainNode | null = null;
let musicRevision = 0;

function getAudioContext() {
  if (typeof window === "undefined") return null;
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
    currentMusicGain.gain.setValueAtTime(config.volume * desiredMusicVolume, context.currentTime);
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
  gain.gain.value = config.volume * desiredMusicVolume;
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
  return audioContext?.state === "running";
}

export async function unlockAudio() {
  const context = getAudioContext();
  if (!context) return false;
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
