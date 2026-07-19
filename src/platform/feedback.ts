import type { PlayerSettings } from "../persistence/profile";
import type { FeedbackCue } from "../game/ports";
import type { GameEvent } from "../game/domain";

const AUDIO_ROOT = "/assets/audio";

const cueConfig: Record<FeedbackCue, { file: string; volume: number; vibration?: number }> = {
  throw: { file: "throw.ogg", volume: 0.36, vibration: 12 },
  open: { file: "open.ogg", volume: 0.38, vibration: 18 },
  merge: { file: "merge.ogg", volume: 0.42, vibration: 28 },
  "merge-good": { file: "merge-good.ogg", volume: 0.48, vibration: 34 },
  "merge-amazing": { file: "merge-amazing.ogg", volume: 0.52, vibration: 45 },
  "merge-unbelievable": { file: "merge-unbelievable.ogg", volume: 0.56, vibration: 60 },
  order: { file: "order.ogg", volume: 0.46, vibration: 34 },
  skill: { file: "skill.ogg", volume: 0.4, vibration: 24 },
  complete: { file: "complete.ogg", volume: 0.55, vibration: 55 },
  error: { file: "error.ogg", volume: 0.38, vibration: 20 },
};

const soundPool = new Map<FeedbackCue, HTMLAudioElement[]>();
let backgroundMusic: HTMLAudioElement | null = null;
let desiredMusic: BackgroundMusicMode = "off";
let unlockListenerInstalled = false;

export type BackgroundMusicMode = "menu" | "game" | "off";

function playableSound(cue: FeedbackCue) {
  if (typeof Audio === "undefined") return null;
  const pool = soundPool.get(cue) ?? [];
  const sound = pool.find((candidate) => candidate.paused || candidate.ended)
    ?? new Audio(`${AUDIO_ROOT}/sfx/${cueConfig[cue].file}`);
  if (!pool.includes(sound)) {
    sound.preload = "auto";
    pool.push(sound);
    if (pool.length > 4) pool.shift();
    soundPool.set(cue, pool);
  }
  sound.volume = cueConfig[cue].volume;
  sound.currentTime = 0;
  return sound;
}

function playSound(cue: FeedbackCue) {
  const sound = playableSound(cue);
  if (sound) void sound.play().catch(() => undefined);
}

function musicFile(mode: Exclude<BackgroundMusicMode, "off">) {
  return mode === "game" ? `${AUDIO_ROOT}/music/game-upbeat.ogg` : `${AUDIO_ROOT}/music/menu-calm.mp3`;
}

function installMusicUnlockListener() {
  if (unlockListenerInstalled || typeof document === "undefined") return;
  unlockListenerInstalled = true;
  document.addEventListener("pointerdown", () => {
    unlockListenerInstalled = false;
    if (desiredMusic !== "off") void backgroundMusic?.play().catch(installMusicUnlockListener);
  }, { capture: true, once: true });
}

export function setBackgroundMusic(mode: BackgroundMusicMode, settings: PlayerSettings) {
  desiredMusic = settings.soundEnabled ? mode : "off";
  if (typeof Audio === "undefined") return;
  backgroundMusic ??= new Audio();
  if (desiredMusic === "off") {
    backgroundMusic.pause();
    return;
  }
  const nextSource = musicFile(desiredMusic);
  if (!backgroundMusic.src.endsWith(nextSource)) {
    backgroundMusic.pause();
    backgroundMusic.src = nextSource;
    backgroundMusic.load();
  }
  backgroundMusic.loop = true;
  backgroundMusic.preload = "auto";
  backgroundMusic.volume = desiredMusic === "game" ? 0.2 : 0.16;
  void backgroundMusic.play().catch(installMusicUnlockListener);
}

export function stopBackgroundMusic() {
  desiredMusic = "off";
  backgroundMusic?.pause();
}

export function emitFeedback(cue: FeedbackCue, settings: PlayerSettings) {
  if (settings.soundEnabled) playSound(cue);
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
