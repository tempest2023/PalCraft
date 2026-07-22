import { useEffect, useRef } from "react";
import type { MergeRoute, SceneDefinition } from "../content/schemas";
import { clearRunSave, loadRunSave, saveRun } from "../persistence/runSave";
import { emitFeedback, feedbackCueForEvent } from "../platform/feedback";
import { useGameStore } from "../state/gameStore";
import { GameSession, type GameSnapshot } from "./GameSession";
import type { Language } from "../i18n";

interface GameBoardProps {
  scene: SceneDefinition;
  route: MergeRoute;
  contentVersion: string;
  seed: number;
  language: Language;
  palOutlineWidth: number;
  onSessionReady: (session: GameSession) => void;
}

export function GameBoard({ scene, route, contentVersion, seed, language, palOutlineWidth, onSessionReady }: GameBoardProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<GameSession | null>(null);

  useEffect(() => {
    if (!hostRef.current) return;
    let completionTimer = 0;
    const session = new GameSession(hostRef.current, scene, route, {
      onSnapshot: (snapshot: GameSnapshot) => {
        const currentToast = useGameStore.getState().toast;
        useGameStore.getState().patchView({
          nextPal: snapshot.nextPal,
          orders: snapshot.orders,
          highestTier: snapshot.highestTier,
          entityCount: snapshot.entityCount,
          combo: snapshot.combo,
          overload: snapshot.overload,
          magnetCooldown: snapshot.magnetCooldown,
          updraftCooldown: snapshot.updraftCooldown,
          orderRescueAvailable: snapshot.orderRescueAvailable,
          throwCooldown: snapshot.throwCooldown,
          throwCooldownTotal: snapshot.throwCooldownTotal,
          orderTransition: snapshot.orderTransition,
          deliveryFlight: snapshot.deliveryFlight,
          coinFlight: snapshot.coinFlight,
          mergeCoinFlight: snapshot.mergeCoinFlight,
          mergeSticker: snapshot.mergeSticker,
          ordersCompletedThisRun: snapshot.ordersCompletedThisRun,
          targetOrders: snapshot.targetOrders,
          completionSummary: snapshot.completionSummary,
          debug: snapshot.debug,
          toast: snapshot.toast || currentToast,
        });
      },
      getProfile: () => useGameStore.getState().profile,
      onProfile: (profile) => useGameStore.getState().applyProfile(profile),
      onComplete: () => {
        useGameStore.getState().setPhase("celebrating");
        completionTimer = window.setTimeout(() => useGameStore.getState().setPhase("completed"), 1600);
      },
      runRepository: { load: loadRunSave, save: saveRun, clear: clearRunSave },
      feedback: { emit: emitFeedback },
      eventSink: {
        publish: (event) => {
          const cue = feedbackCueForEvent(event);
          if (cue) emitFeedback(cue, useGameStore.getState().profile.settings);
        },
      },
      contentVersion,
      seed,
      language,
    });
    sessionRef.current = session;
    onSessionReady(session);
    return () => {
      window.clearTimeout(completionTimer);
      if (sessionRef.current === session) sessionRef.current = null;
      session.dispose();
    };
  }, [contentVersion, language, onSessionReady, route, scene, seed]);

  useEffect(() => {
    sessionRef.current?.setPalOutlineWidth(palOutlineWidth);
  }, [palOutlineWidth]);

  return <div className="game-host" ref={hostRef} />;
}
