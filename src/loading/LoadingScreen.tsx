import { useMemo } from "react";
import type { CSSProperties } from "react";
import { getPalName, type Language } from "../i18n";
import type { ResourceLoadingStage } from "./resourcePreloader";
import "./LoadingScreen.css";

const copy = {
  "zh-CN": {
    title: "正在整理远征背包",
    stages: {
      preparing: "寻找上次的冒险记录",
      content: "读取群岛调查资料",
      images: "召集帕鲁伙伴",
      audio: "装好岛屿的声音",
      finishing: "最后检查一次背包",
    },
    tipLabel: "冒险 TIP",
    enter: "点击任意位置进入游戏",
    retry: "重新整理背包",
    errorTitle: "有几件行李没能装好",
    errorMessage: "检查网络连接后再试一次，我们会从本地缓存继续。",
    tips: [
      "让两只同阶帕鲁碰撞，就能合成更高阶的伙伴。",
      "订单区会显示当前目标，优先规划它能让远征更顺利。",
      "图鉴里的未知剪影，会在你首次发现对应帕鲁后点亮。",
      "技能冷却结束时，图标上的遮罩会完全退去。",
      "暂停并返回主界面不会丢失当前远征进度。",
    ],
  },
  "en-US": {
    title: "Packing for the expedition",
    stages: {
      preparing: "Finding your last adventure",
      content: "Reading island field notes",
      images: "Gathering Pal companions",
      audio: "Packing the sounds of the islands",
      finishing: "Checking the pack one last time",
    },
    tipLabel: "EXPEDITION TIP",
    enter: "Tap anywhere to enter",
    retry: "Pack again",
    errorTitle: "A few supplies did not make it",
    errorMessage: "Check your connection and try again. We will continue from the local cache.",
    tips: [
      "Collide two Pals of the same tier to fuse a stronger companion.",
      "The order area shows your current target. Planning around it keeps the run moving.",
      "Unknown Paldeck silhouettes light up after your first discovery.",
      "A skill is ready when the shade has completely cleared from its icon.",
      "Pausing and returning home preserves your current expedition.",
    ],
  },
  "ja-JP": {
    title: "遠征バッグを準備中",
    stages: {
      preparing: "前回の冒険記録を探しています",
      content: "島々の調査資料を読んでいます",
      images: "パルの仲間を集めています",
      audio: "島の音を詰め込んでいます",
      finishing: "バッグを最後に確認しています",
    },
    tipLabel: "冒険 TIP",
    enter: "画面をタップしてゲームへ",
    retry: "もう一度準備する",
    errorTitle: "いくつかの荷物を準備できませんでした",
    errorMessage: "通信状況を確認して、もう一度お試しください。キャッシュから続行します。",
    tips: [
      "同じティアのパルをぶつけると、より強い仲間に合成できます。",
      "依頼エリアの目標を優先すると、遠征がスムーズに進みます。",
      "図鑑の未知のシルエットは、初めて発見すると明るくなります。",
      "スキルアイコンの覆いが消えると、もう一度使用できます。",
      "一時停止してホームへ戻っても、現在の遠征は保存されます。",
    ],
  },
} as const;

type BootStage = ResourceLoadingStage | "preparing" | "content";

interface LoadingScreenProps {
  progress: number;
  stage: BootStage;
  language: Language;
  showTips?: boolean;
  reducedMotion?: boolean;
  error?: boolean;
  readyToEnter?: boolean;
  entering?: boolean;
  onRetry?: () => void;
  onEnter?: () => void;
}

export function LoadingScreen({
  progress,
  stage,
  language,
  showTips = false,
  reducedMotion = false,
  error = false,
  readyToEnter = false,
  entering = false,
  onRetry,
  onEnter,
}: LoadingScreenProps) {
  const text = copy[language];
  const percentage = Math.max(0, Math.min(100, Math.round(progress)));
  const tip = useMemo(() => {
    const index = Math.floor(Math.random() * text.tips.length);
    return text.tips[index];
  }, [text.tips]);
  const gameTitleLead = language === "en-US" ? "MERGE" : "合成";
  const localizedPalName = getPalName("jetragon", language);
  const gameTitleName = language === "en-US" ? localizedPalName.toUpperCase() : localizedPalName;
  const gameTitle = language === "en-US"
    ? `${gameTitleLead} TO ${gameTitleName}`
    : `${gameTitleLead}${gameTitleName}`;
  const titleCharacters = (value: string, offset: number, accentIndex = -1) => (
    [...value].map((character, index) => (
      <i
        className={`loading-title-char loading-title-char--${(offset + index) % 5}${index === accentIndex ? " is-pink-accent" : ""}`}
        data-char={character}
        key={`${character}-${index}`}
      >
        {character === " " ? "\u00a0" : character}
      </i>
    ))
  );
  const style = {
    "--loading-ratio": percentage / 100,
  } as CSSProperties;

  return (
    <main
      className={`loading-screen${percentage >= 100 ? " is-complete" : ""}${readyToEnter ? " is-ready" : ""}${entering ? " is-entering" : ""}${error ? " has-error" : ""}`}
      data-language={language}
      data-reduced-motion={reducedMotion || undefined}
      aria-busy={!error && !readyToEnter}
    >
      <div className="loading-sky" aria-hidden="true">
        <i /><i /><i />
      </div>
      <section className="loading-card">
        <div className="loading-brand">
          <img src="/assets/branding/game-icon.png" alt="" />
          <span><b>PALCRAFT</b><small>POCKET EXPEDITION</small></span>
        </div>

        <h1 className="loading-game-title" data-language={language} aria-label={gameTitle}>
          <span className="loading-title-word" aria-hidden="true">
            {titleCharacters(gameTitleLead, 0)}
          </span>
          {language === "en-US" && (
            <span className="loading-title-word loading-title-to" aria-hidden="true">
              {titleCharacters("TO", gameTitleLead.length)}
            </span>
          )}
          <span className="loading-title-word loading-title-name" aria-hidden="true">
            {titleCharacters(gameTitleName, gameTitleLead.length + (language === "en-US" ? 2 : 0), language === "zh-CN" ? 1 : 0)}
          </span>
        </h1>

        {!readyToEnter && (
          <div className="loading-copy" aria-live="polite">
            <span>{error ? "PACKING PAUSED" : "NOW LOADING"}</span>
            <h2>{error ? text.errorTitle : text.title}</h2>
            <p>{error ? text.errorMessage : text.stages[stage]}</p>
          </div>
        )}

        <div className="loading-journey" style={style}>
          <div className="loading-cat-runner" aria-hidden="true">
            <div className="loading-cat">
              <img src="/assets/pals/cattiva/portrait.png" alt="" />
            </div>
          </div>
          <div
            className="loading-track"
            role="progressbar"
            aria-label={readyToEnter ? text.enter : text.stages[stage]}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percentage}
          >
            <i style={{ transform: `scaleX(${percentage / 100})` }} />
            <span aria-hidden="true" />
            <strong>{`${percentage}%`}</strong>
          </div>
        </div>

        {error ? (
          <button className="loading-retry" type="button" onClick={onRetry}>{text.retry}</button>
        ) : readyToEnter ? (
          <aside className="loading-enter-prompt" aria-hidden="true">
            <strong>{text.enter}</strong>
          </aside>
        ) : showTips ? (
          <aside className="loading-tip">
            <span>{text.tipLabel}</span>
            <p>{tip}</p>
          </aside>
        ) : null}
      </section>
      {readyToEnter && (
        <div
          className="loading-enter-surface"
          role="button"
          aria-label={text.enter}
          onClick={onEnter}
        />
      )}
    </main>
  );
}
