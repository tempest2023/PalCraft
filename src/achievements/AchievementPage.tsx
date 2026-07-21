import { useMemo, useState } from "react";
import type { Language } from "../i18n";
import type { Profile } from "../persistence/profile";
import {
  achievementCondition,
  achievementMetricValue,
  achievementRarityLabel,
  achievements,
  type AchievementDefinition,
} from "./catalog";
import { AchievementIcon } from "./AchievementIcon";

type Filter = "all" | "unlocked" | "locked";

const pageCopy = {
  "zh-CN": {
    title: "成就图鉴", eyebrow: "ACHIEVEMENT JOURNAL", progress: "远征荣誉进度", hint: "每一次合成、交付与发现，都会在这里留下闪亮的证据。",
    all: "全部", unlocked: "已解锁", locked: "未解锁", current: "当前进度", back: "返回主界面", empty: "这片荣誉墙暂时还是空的。",
  },
  "en-US": {
    title: "Achievements", eyebrow: "ACHIEVEMENT JOURNAL", progress: "Expedition honors", hint: "Every fusion, delivery, and discovery leaves a bright mark here.",
    all: "All", unlocked: "Unlocked", locked: "Locked", current: "Progress", back: "Back to home", empty: "This part of the honor wall is still empty.",
  },
  "ja-JP": {
    title: "実績図鑑", eyebrow: "ACHIEVEMENT JOURNAL", progress: "遠征栄誉の進捗", hint: "合成、納品、発見のすべてが、ここに輝く証として残ります。",
    all: "すべて", unlocked: "解放済み", locked: "未解放", current: "現在の進捗", back: "ホームに戻る", empty: "この栄誉の壁はまだ空っぽです。",
  },
} as const;

function AchievementRow({ definition, profile, language, unlocked }: { definition: AchievementDefinition; profile: Profile; language: Language; unlocked: boolean }) {
  const value = achievementMetricValue(definition.metric, profile);
  const progress = Math.min(1, value / definition.target);
  const number = new Intl.NumberFormat(language);
  return (
    <li className={`achievement-row achievement-row--${definition.rarity}${unlocked ? " is-unlocked" : " is-locked"}`}>
      <AchievementIcon rarity={definition.rarity} symbolCount={definition.symbolCount} locked={!unlocked} />
      <div className="achievement-row-copy">
        <div className="achievement-row-heading">
          <span>{achievementRarityLabel(definition.rarity, language)}</span>
          <small>{unlocked ? pageCopy[language].unlocked : pageCopy[language].locked}</small>
        </div>
        <h2>{definition.title[language]}</h2>
        <p>{unlocked ? definition.unlockedDescription[language] : achievementCondition(definition, language)}</p>
        <div className="achievement-row-progress">
          <i aria-hidden="true"><b style={{ transform: `scaleX(${progress})` }} /></i>
          <span>{pageCopy[language].current}</span>
          <strong>{number.format(Math.min(value, definition.target))} / {number.format(definition.target)}</strong>
        </div>
      </div>
    </li>
  );
}

export function AchievementPage({ profile, language, onBack }: { profile: Profile; language: Language; onBack: () => void }) {
  const [filter, setFilter] = useState<Filter>("all");
  const text = pageCopy[language];
  const unlockedIds = useMemo(() => {
    const savedIds = new Set(profile.unlockedAchievementIds);
    return new Set(achievements.filter((definition) => savedIds.has(definition.id)).map((definition) => definition.id));
  }, [profile.unlockedAchievementIds]);
  const unlocked = unlockedIds.size;
  const filtered = useMemo(() => achievements.filter((definition) => {
    const isUnlocked = unlockedIds.has(definition.id);
    return filter === "all" || (filter === "unlocked" ? isUnlocked : !isUnlocked);
  }), [filter, unlockedIds]);

  return (
    <section className="mobile-page page-surface scroll-page achievement-screen">
      <header className="page-header">
        <button className="back-button" onClick={onBack} aria-label={text.back}><img className="ui-icon" src="/assets/ui/generated/back.png" alt="" /></button>
        <div><h1>{text.title}</h1><span>{text.eyebrow}</span></div>
        <div className="page-counter">{unlocked}<small> / {achievements.length}</small></div>
      </header>

      <div className="achievement-banner">
        <AchievementIcon rarity="legendary" symbolCount={3} />
        <div><span>{text.progress}</span><strong>{Math.round((unlocked / achievements.length) * 100)}%</strong><p>{text.hint}</p></div>
        <i aria-hidden="true"><b style={{ transform: `scaleX(${unlocked / achievements.length})` }} /></i>
      </div>

      <nav className="achievement-filters" aria-label={text.title}>
        {(["all", "unlocked", "locked"] as const).map((value) => (
          <button key={value} className={filter === value ? "is-selected" : ""} aria-pressed={filter === value} onClick={() => setFilter(value)}>
            {text[value]}
            {value !== "all" && <small>{value === "unlocked" ? unlocked : achievements.length - unlocked}</small>}
          </button>
        ))}
      </nav>

      {filtered.length > 0
        ? <ol className="achievement-list">{filtered.map((definition) => <AchievementRow key={definition.id} definition={definition} profile={profile} language={language} unlocked={unlockedIds.has(definition.id)} />)}</ol>
        : <p className="achievement-empty">{text.empty}</p>}
    </section>
  );
}

export function AchievementToast({ definition, language, onDismiss }: { definition: AchievementDefinition; language: Language; onDismiss: () => void }) {
  const label = language === "zh-CN" ? "成就达成" : language === "ja-JP" ? "実績解除" : "ACHIEVEMENT UNLOCKED";
  const dismiss = language === "zh-CN" ? "关闭成就提醒" : language === "ja-JP" ? "実績通知を閉じる" : "Dismiss achievement notification";
  return (
    <aside className={`achievement-toast achievement-toast--${definition.rarity}`} role="status" aria-live="polite">
      <AchievementIcon rarity={definition.rarity} symbolCount={definition.symbolCount} />
      <div><span>{label} · {achievementRarityLabel(definition.rarity, language)}</span><strong>{definition.title[language]}</strong><p>{definition.unlockedDescription[language]}</p></div>
      <button onClick={onDismiss} aria-label={dismiss}>×</button>
    </aside>
  );
}
