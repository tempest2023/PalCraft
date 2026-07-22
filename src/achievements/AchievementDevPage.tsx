import { useMemo } from "react";
import type { Language } from "../i18n";
import type { Profile } from "../persistence/profile";
import { achievementCondition, achievements } from "./catalog";
import { AchievementIcon } from "./AchievementIcon";

interface AchievementDevPageProps {
  profile: Profile;
  language: Language;
  onBack: () => void;
  onSetUnlocked: (id: string, unlocked: boolean) => void;
  onSetAllUnlocked: (unlocked: boolean) => void;
}

export function AchievementDevPage({
  profile,
  language,
  onBack,
  onSetUnlocked,
  onSetAllUnlocked,
}: AchievementDevPageProps) {
  const unlockedIds = useMemo(() => new Set(profile.unlockedAchievementIds), [profile.unlockedAchievementIds]);

  return (
    <section className="mobile-page page-surface scroll-page achievement-dev-screen">
      <header className="page-header">
        <button className="back-button" onClick={onBack} aria-label="返回 DEV 工具">
          <img className="ui-icon" src="/assets/ui/generated/back.png" alt="" />
        </button>
        <div><h1>成就控制</h1><span>ACHIEVEMENT LAB</span></div>
        <div className="page-counter">{unlockedIds.size}<small> / {achievements.length}</small></div>
      </header>

      <div className="achievement-dev-console">
        <div>
          <span>DEV ONLY</span>
          <strong>手动覆盖解锁状态</strong>
          <p>逐项激活会触发左侧提醒并写入本机。关闭不会回退统计进度，满足条件后仍可能再次自动解锁。</p>
        </div>
        <div className="achievement-dev-batch">
          <button onClick={() => onSetAllUnlocked(true)}>全部激活</button>
          <button onClick={() => onSetAllUnlocked(false)}>全部关闭</button>
        </div>
      </div>

      <ol className="achievement-dev-list">
        {achievements.map((definition) => {
          const unlocked = unlockedIds.has(definition.id);
          return (
            <li className={`achievement-dev-item achievement-row--${definition.rarity}${unlocked ? " is-active" : ""}`} key={definition.id}>
              <AchievementIcon rarity={definition.rarity} symbolCount={definition.symbolCount} locked={!unlocked} />
              <div className="achievement-dev-copy">
                <small>{definition.id}</small>
                <strong>{definition.title[language]}</strong>
                <p>{achievementCondition(definition, language)}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={unlocked}
                aria-label={`${unlocked ? "关闭" : "激活"}${definition.title[language]}`}
                onClick={() => onSetUnlocked(definition.id, !unlocked)}
              ><i aria-hidden="true" /><span>{unlocked ? "关闭" : "激活"}</span></button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
