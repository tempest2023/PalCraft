import type { CSSProperties } from "react";
import { achievementIconKind, type AchievementRarity } from "./catalog";

const layouts: Readonly<Record<number, readonly [number, number, number][]>> = {
  1: [[48, 48, 1.65]],
  2: [[34, 56, 1.05], [62, 40, 1.05]],
  3: [[25, 59, 0.9], [48, 35, 0.9], [71, 59, 0.9]],
  4: [[29, 31, 0.82], [67, 31, 0.82], [29, 67, 0.82], [67, 67, 0.82]],
  5: [[48, 22, 0.76], [23, 46, 0.76], [73, 46, 0.76], [33, 73, 0.76], [63, 73, 0.76]],
};

function Medal() {
  return (
    <g className="achievement-symbol achievement-symbol--medal">
      <path className="achievement-symbol-shadow" d="M-10-17h8L0-4l-9 6zM2-17h8L9 2 0-4z" />
      <path className="achievement-symbol-ribbon" d="M-9-19h8L0-5l-8 5zM1-19h8L8 0 0-5z" />
      <circle className="achievement-symbol-rim" cy="6" r="13" />
      <circle className="achievement-symbol-face" cy="6" r="9.2" />
      <path className="achievement-symbol-mark" d="m0-1 2.1 4.3 4.7.7-3.4 3.3.8 4.7L0 9.8-4.2 12l.8-4.7L-6.8 4l4.7-.7z" />
    </g>
  );
}

function Trophy() {
  return (
    <g className="achievement-symbol achievement-symbol--trophy">
      <path className="achievement-symbol-shadow" d="M-12-15h24v8c0 10-5 16-12 16S-12 3-12-7z" />
      <path className="achievement-symbol-rim" d="M-11-18h22v9C11 1 6 7 0 7S-11 1-11-9z" />
      <path className="achievement-symbol-face" d="M-7-14H7v5C7-2 4 2 0 2s-7-4-7-11z" />
      <path className="achievement-symbol-rim" d="M-10-12h-6v3c0 6 4 10 10 10v-4c-3 0-5-2-5-6h1zm20 0h6v3c0 6-4 10-10 10v-4c3 0 5-2 5-6h-1zM-2 5h4v7h-4zM-8 12H8l3 5h-22z" />
      <path className="achievement-symbol-mark" d="m0-10 1.7 3.4 3.8.6-2.8 2.7.7 3.8L0-1.3-3.4.5l.7-3.8L-5.5-6l3.8-.6z" />
    </g>
  );
}

export function AchievementIcon({
  rarity,
  symbolCount,
  locked = false,
  className = "",
}: {
  rarity: AchievementRarity;
  symbolCount: number;
  locked?: boolean;
  className?: string;
}) {
  const trophy = achievementIconKind(rarity) === "trophy";
  const symbols = layouts[Math.max(1, Math.min(5, symbolCount))] ?? layouts[1];
  return (
    <span className={`achievement-icon achievement-icon--${rarity}${locked ? " is-locked" : ""} ${className}`.trim()}>
      <svg viewBox="0 0 96 96" aria-hidden="true" style={{ "--achievement-symbols": symbols.length } as CSSProperties}>
        {symbols.map(([x, y, scale], index) => (
          <g key={index} transform={`translate(${x} ${y}) scale(${scale})`}>
            {trophy ? <Trophy /> : <Medal />}
          </g>
        ))}
        {locked && (
          <g className="achievement-icon-lock" transform="translate(70 70)">
            <circle r="17" />
            <path d="M-7-2v-4a7 7 0 0 1 14 0v4M-9-2H9v13H-9z" />
          </g>
        )}
      </svg>
    </span>
  );
}
