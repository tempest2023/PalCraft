import { useEffect, useRef } from "react";
import type { MergeRoute, SceneDefinition } from "../content/schemas";
import { useGameStore } from "../state/gameStore";
import { GameSession, type GameSnapshot } from "./GameSession";

interface GameBoardProps {
  scene: SceneDefinition;
  route: MergeRoute;
  seed: number;
  onSessionReady: (session: GameSession) => void;
}

export function GameBoard({ scene, route, seed, onSessionReady }: GameBoardProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hostRef.current) return;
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
          shakeCooldown: snapshot.shakeCooldown,
          debug: snapshot.debug,
          toast: snapshot.toast || currentToast,
        });
      },
      getProfile: () => useGameStore.getState().profile,
      onProfile: (profile) => useGameStore.getState().applyProfile(profile),
      onComplete: () => useGameStore.getState().setPhase("completed"),
      seed,
    });
    onSessionReady(session);
    return () => session.dispose();
  }, [onSessionReady, route, scene, seed]);

  return <div className="game-host" ref={hostRef} />;
}
