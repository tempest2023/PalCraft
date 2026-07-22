import { achievementAssetPath } from "./catalog";

type AchievementIconVariant = "menu" | "summary";

export function AchievementMenuBadge({ count }: { count: number }) {
  return count > 0 ? <em className="achievement-menu-count">{count}</em> : null;
}

export function AchievementIcon({
  achievementId,
  variant = "menu",
  locked = false,
  className = "",
}: {
  achievementId?: string;
  variant?: AchievementIconVariant;
  locked?: boolean;
  className?: string;
}) {
  const source = achievementId
    ? achievementAssetPath(achievementId)
    : variant === "summary"
      ? "/assets/achievements/summary.png"
      : "/assets/ui/generated/achievement.png";

  return (
    <span className={`achievement-icon${locked ? " is-locked" : ""} ${className}`.trim()}>
      <img src={source} alt="" aria-hidden="true" />
      {locked && (
        <svg className="achievement-icon-lock" viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="16" />
          <path d="M12 16v-3a6 6 0 0 1 12 0v3M10 16h16v12H10z" />
        </svg>
      )}
    </span>
  );
}
