export const MINIMUM_BOOT_LOADING_MS = 3000;

export function pacedBootProgress(
  resourceProgress: number,
  elapsedMs: number,
  minimumDurationMs = MINIMUM_BOOT_LOADING_MS,
) {
  const safeResourceProgress = Math.max(0, Math.min(100, resourceProgress));
  const timedProgress = minimumDurationMs <= 0
    ? 100
    : Math.max(0, Math.min(100, (elapsedMs / minimumDurationMs) * 100));
  return Math.min(safeResourceProgress, timedProgress);
}
