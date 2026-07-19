import type { PlayerSettings } from "../persistence/profile";
import type { RunSave } from "../persistence/runSave";
import type { GameEvent } from "./domain";

export type FeedbackCue =
  | "throw"
  | "open"
  | "merge"
  | "merge-good"
  | "merge-amazing"
  | "merge-unbelievable"
  | "order"
  | "skill"
  | "complete"
  | "error";

export interface RunRepository {
  load(): RunSave | null;
  save(run: RunSave): void;
  clear(): void;
}

export interface FeedbackPort {
  emit(cue: FeedbackCue, settings: PlayerSettings): void;
}

export interface GameEventSink {
  publish(event: GameEvent): void;
}
