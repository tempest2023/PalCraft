import type { PlayerSettings } from "../persistence/profile";
import type { FeedbackCue } from "../game/ports";
import type { GameEvent } from "../game/domain";

const cueNotes: Record<FeedbackCue, { frequency: number; duration: number; gain: number; vibration?: number }> = {
  throw: { frequency: 220, duration: 0.08, gain: 0.025, vibration: 12 },
  open: { frequency: 440, duration: 0.12, gain: 0.035, vibration: 18 },
  merge: { frequency: 620, duration: 0.18, gain: 0.045, vibration: 28 },
  order: { frequency: 780, duration: 0.22, gain: 0.04, vibration: 34 },
  skill: { frequency: 330, duration: 0.16, gain: 0.035, vibration: 24 },
  complete: { frequency: 920, duration: 0.42, gain: 0.05, vibration: 55 },
  error: { frequency: 145, duration: 0.12, gain: 0.028, vibration: 20 },
};

let audioContext: AudioContext | null = null;

function playTone(cue: FeedbackCue) {
  if (typeof window === "undefined" || !("AudioContext" in window || "webkitAudioContext" in window)) return;
  const AudioContextConstructor = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextConstructor) return;
  audioContext ??= new AudioContextConstructor();
  const context = audioContext;
  if (context.state === "suspended") void context.resume();
  const note = cueNotes[cue];
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = cue === "error" ? "square" : cue === "complete" ? "triangle" : "sine";
  oscillator.frequency.setValueAtTime(note.frequency, context.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(note.frequency * (cue === "throw" ? 1.45 : 0.78), context.currentTime + note.duration);
  gain.gain.setValueAtTime(note.gain, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + note.duration);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + note.duration);
}

export function emitFeedback(cue: FeedbackCue, settings: PlayerSettings) {
  if (settings.soundEnabled) playTone(cue);
  if (settings.hapticsEnabled && typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(cueNotes[cue].vibration ?? 12);
  }
}

export function feedbackCueForEvent(event: GameEvent): FeedbackCue | null {
  switch (event.type) {
    case "ball.thrown": return "throw";
    case "pal.spawned": return "open";
    case "pal.merged": return event.terminal ? "complete" : "merge";
    case "order.completed": return "order";
    case "skill.used":
    case "next.rerolled": return "skill";
    case "board.overloaded": return "error";
    case "session.started":
    case "run.completed": return null;
  }
}
