export interface RenderRecoveryTransition {
  changed: boolean;
  shouldPause: boolean;
  shouldResume: boolean;
}

const unchanged: RenderRecoveryTransition = {
  changed: false,
  shouldPause: false,
  shouldResume: false,
};

export class RenderRecoveryState {
  private lost = false;
  private wasPaused = false;
  private pauseRevisionAtLoss = 0;

  lose(currentPaused: boolean, pauseRevision: number): RenderRecoveryTransition {
    if (this.lost) return unchanged;
    this.lost = true;
    this.wasPaused = currentPaused;
    this.pauseRevisionAtLoss = pauseRevision;
    return {
      changed: true,
      shouldPause: !currentPaused,
      shouldResume: false,
    };
  }

  restore(currentPauseRevision: number): RenderRecoveryTransition {
    if (!this.lost) return unchanged;
    this.lost = false;
    return {
      changed: true,
      shouldPause: false,
      shouldResume: !this.wasPaused && currentPauseRevision === this.pauseRevisionAtLoss,
    };
  }

  get isLost() {
    return this.lost;
  }
}
