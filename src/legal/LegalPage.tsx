import type { Language } from "../i18n";

export type LegalPageId = "privacy" | "terms" | "copyright";

interface LegalPageProps {
  page: LegalPageId;
  language: Language;
  onBack: () => void;
  onNavigate: (page: LegalPageId) => void;
}

interface LegalSection {
  title: string;
  paragraphs?: readonly string[];
  items?: readonly string[];
}

interface LegalPageCopy {
  title: string;
  kicker: string;
  counter: string;
  summary: string;
  notice?: boolean;
  sections: readonly LegalSection[];
}

interface LegalLocaleCopy {
  backLabel: string;
  navLabel: string;
  effectiveDate: string;
  footnote: string;
  pages: Readonly<Record<LegalPageId, LegalPageCopy>>;
}

const legalCopy: Readonly<Record<Language, LegalLocaleCopy>> = {
  "zh-CN": {
    backLabel: "返回设置",
    navLabel: "法律页面",
    effectiveDate: "生效及最近更新日期：2026 年 8 月 8 日",
    footnote: "非官方、非商业的《Palworld》同人教育示范项目。",
    pages: {
      privacy: {
        title: "隐私政策",
        kicker: "PRIVACY POLICY",
        counter: "PRIV",
        summary: "匿名使用统计默认关闭；只有在你主动开启后，应用才会发送最小化的游戏启动与渠道数据。",
        sections: [
          {
            title: "选择性匿名统计",
            paragraphs: ["本应用不要求注册账号，也不请求姓名、邮箱、电话号码、通讯录、照片、精确位置、支付信息或设备广告标识符。「匿名使用数据」默认关闭，只有在你主动开启后才会连接 GameAnalytics。"],
          },
          {
            title: "统计数据的内容与用途",
            paragraphs: ["开启后，应用会发送随机生成的匿名设备标识、会话开始与时长、首次统计启动、游戏开始、应用版本、语言、来源渠道分类，以及浏览器、操作系统、设备类别和连接类型等基础技术信息。GameAnalytics 会通过请求 IP 推断粗略国家或地区。上述数据仅通过 GameAnalytics 制作聚合分析看板，用于了解经同意的用户规模、粗略区域分布、活跃情况、渠道效果，并规划游戏后续宣发；不用于针对个人的广告投放或用户画像。不主动请求或上传姓名、联系方式、精确位置、支付资料等敏感信息，也不上传游戏存档、完整 URL、搜索关键词或广告标识符。数据由 GameAnalytics ApS 及其关联公司 GameAnalytics Limited 作为服务提供商处理，可能发生跨境传输。"],
          },
          {
            title: "仅保存在设备上的游戏数据",
            paragraphs: [
              "为了保存游戏进度，本应用会在浏览器本地存储或桌面应用的本地数据目录中保存设置、关卡进度、成就与未完成对局。这些数据由应用代码留在当前设备，不会上传到开发者服务器。",
              "清除浏览器网站数据、清除桌面应用数据或卸载应用即可移除相应的本地记录。",
            ],
          },
          {
            title: "网页访问与托管说明",
            paragraphs: ["网页版本只从当前站点加载游戏代码、图片、字体和音频，不会在后台向 Google Fonts 请求字体。托管服务商或内容分发网络可能为保障安全与可用性而处理基础访问日志；这不是本应用代码用于识别、跟踪或建立用户画像的数据收集。"],
          },
          {
            title: "撤回同意与外部链接",
            paragraphs: ["你可随时在设置中关闭「匿名使用数据」，关闭后不再发送新的统计事件。版权页中的外部来源链接仅在你主动打开后才会访问第三方网站。"],
          },
        ],
      },
      terms: {
        title: "服务条款",
        kicker: "TERMS OF SERVICE",
        counter: "TOS",
        summary: "本游戏仅用于非商业的教育示范与个人娱乐，不得将本游戏或其内容用于商业目的。",
        sections: [
          {
            title: "接受条款",
            paragraphs: [
              "访问、运行或下载《合成空涡龙》即表示你同意遵守本条款。如果你不同意，请停止使用本游戏。",
              "接受本服务条款或继续游玩不代表同意匿名统计。只有在首启提示中主动点击「同意并开启」后，应用才会通过 GameAnalytics 制作用于用户规模、粗略区域分布、渠道效果和后续宣发规划的聚合看板。",
            ],
          },
          {
            title: "允许的用途",
            paragraphs: ["你可以免费将本游戏用于个人娱乐、课堂展示、学习交流、软件开发教学和非商业研究。开发者不通过本游戏收取费用，也未接入广告、内购、赞助或捐赠入口。"],
          },
          {
            title: "禁止的用途",
            items: [
              "不得出售、收费分发、出租本游戏，或利用本游戏投放广告、拉取赞助、引导付费及开展其他营利活动。",
              "不得暗示本游戏由 Pocketpair 制作、授权、认可或运营，也不得将其包装成官方产品。",
              "不得利用本游戏侵犯任何个人、组织或第三方的著作权、商标权、隐私权及其他合法权利。",
            ],
          },
          {
            title: "二次创作与免责声明",
            paragraphs: ["本项目以非官方同人作品形式制作，并以遵守 Pocketpair 的二次创作准则为前提。该准则不构成对具体作品的授权、保证或官方认可。本游戏按“现状”免费提供，不承诺持续可用、无错误或适合特定用途。"],
          },
        ],
      },
      copyright: {
        title: "版权与来源",
        kicker: "COPYRIGHT & SOURCES",
        counter: "©",
        notice: true,
        summary: "本项目是非官方、非商业的《Palworld》同人教育示范项目，与 Pocketpair 不存在隶属、授权、赞助或背书关系。",
        sections: [
          {
            title: "项目原创部分",
            paragraphs: ["本项目自行实现了网页与桌面应用代码、合成玩法编排、界面设计、关卡结构、数值平衡和原创文字。除另有明确许可外，这些原创部分仅供本项目的非商业教育示范使用。"],
          },
          {
            title: "《Palworld》相关权利",
            paragraphs: ["《Palworld》、帕鲁角色、名称、图像及相关商标和世界观元素的权利归 Pocketpair, Inc. 及相应权利人所有。本项目不主张拥有这些第三方内容，也不声称获得官方授权。"],
          },
          {
            title: "资料与素材来源",
            items: [
              "名称与图鉴资料：帕鲁名称、图鉴编号及用于核对的公开资料参考 paldb.cc。",
              "角色图像：当前运行素材主要取自 Palworld Wiki 的公开文件页，逐项来源记录在素材清单中。",
              "音乐与音效：来自 OpenGameArt 与 Kenney，按 CC0 / 公有领域条款使用。",
              "标题字体：Lilita One 按 SIL Open Font License 1.1 随应用本地提供。",
            ],
          },
          {
            title: "无官方混淆与权利反馈",
            paragraphs: ["本项目无意侵犯或替代任何权利人的作品，也不会以官方产品名义传播。二次创作准则并不是对具体作品“不侵权”的法律保证；如权利人认为某项内容使用不当，开发者会核查并在必要时更正、替换、下架或停止分发相关内容。"],
          },
        ],
      },
    },
  },
  "en-US": {
    backLabel: "Back to settings",
    navLabel: "Legal pages",
    effectiveDate: "Effective and last updated: August 8, 2026",
    footnote: "An unofficial, noncommercial Palworld fan project created for educational demonstration.",
    pages: {
      privacy: {
        title: "Privacy Policy",
        kicker: "PRIVACY POLICY",
        counter: "PRIV",
        summary: "Anonymous usage analytics is off by default. The app sends minimal game-start and acquisition data only after you actively enable it.",
        sections: [
          {
            title: "Optional anonymous analytics",
            paragraphs: ["The app does not require an account or request your name, email address, phone number, contacts, photos, precise location, payment information, or advertising identifier. Anonymous usage data is off by default and the app connects to GameAnalytics only after you actively enable it."],
          },
          {
            title: "Analytics data and purpose",
            paragraphs: ["When enabled, the app sends a randomly generated anonymous device identifier, session start and duration, first analytics open, game start, app version, language, categorized acquisition channel, and basic browser, operating-system, device-category, and connection information. GameAnalytics derives an approximate country or region from the request IP address. The data is used only through GameAnalytics to create aggregate dashboards covering the consented audience size, approximate regional distribution, activity, channel performance, and future game-promotion planning; it is not used for personalized advertising or individual profiling. We do not intentionally request or upload sensitive information such as names, contact details, precise location, or payment data, and game saves, complete URLs, search terms, and advertising identifiers are not uploaded. GameAnalytics ApS and its affiliate GameAnalytics Limited process this data as our service providers, which may involve international transfer."],
          },
          {
            title: "Game data stored only on your device",
            paragraphs: [
              "To preserve progress, the app stores settings, level progress, achievements, and unfinished runs in browser local storage or the desktop app's local data directory. The application code keeps this data on the current device and does not upload it to a developer server.",
              "You can remove these records by clearing the site's browser data, clearing the desktop app's data, or uninstalling the app.",
            ],
          },
          {
            title: "Web access and hosting",
            paragraphs: ["The web version loads game code, images, fonts, and audio only from the current site and does not request fonts from Google Fonts. A hosting provider or content delivery network may process basic access logs for security and availability. This is not collection by the application code for identification, tracking, or user profiling."],
          },
          {
            title: "Withdrawal and external links",
            paragraphs: ["You can turn off Anonymous usage data in Settings at any time. No new analytics events are sent after it is disabled. Third-party source links on the copyright page are contacted only when you choose to open them."],
          },
        ],
      },
      terms: {
        title: "Terms of Service",
        kicker: "TERMS OF SERVICE",
        counter: "TOS",
        summary: "This game is provided solely for noncommercial educational demonstration and personal entertainment. The game and its content may not be used for commercial purposes.",
        sections: [
          {
            title: "Acceptance of these terms",
            paragraphs: [
              "By accessing, running, or downloading PalCraft, you agree to these terms. If you do not agree, please stop using the game.",
              "Accepting these Terms or continuing to play does not constitute consent to anonymous analytics. The app uses GameAnalytics to create aggregate dashboards for audience size, approximate regional distribution, channel performance, and future promotion planning only after you actively select Allow and enable in the first-run prompt.",
            ],
          },
          {
            title: "Permitted uses",
            paragraphs: ["You may use the game free of charge for personal entertainment, classroom demonstrations, learning, software-development education, and noncommercial research. The developer does not charge for the game and has not included advertising, in-app purchases, sponsorships, or donation links."],
          },
          {
            title: "Prohibited uses",
            items: [
              "You may not sell, rent, or distribute the game for a fee, or use it for advertising, sponsorship, paid promotion, or any other profit-oriented activity.",
              "You may not suggest that the game was created, authorized, approved, or operated by Pocketpair, or present it as an official product.",
              "You may not use the game in a way that infringes any person's or third party's copyright, trademark, privacy, or other legal rights.",
            ],
          },
          {
            title: "Derivative work and disclaimer",
            paragraphs: ["This project is an unofficial fan work created with the intention of following Pocketpair's Guidelines for Derivative Works. Those guidelines do not authorize, guarantee, or officially approve any specific work. The game is provided free of charge “as is,” without a promise of uninterrupted availability, freedom from errors, or fitness for a particular purpose."],
          },
        ],
      },
      copyright: {
        title: "Copyright & Sources",
        kicker: "COPYRIGHT & SOURCES",
        counter: "©",
        notice: true,
        summary: "PalCraft is an unofficial, noncommercial Palworld fan project for educational demonstration. It is not affiliated with, authorized, sponsored, or endorsed by Pocketpair.",
        sections: [
          {
            title: "Original project elements",
            paragraphs: ["This project independently implements its web and desktop application code, merge-gameplay arrangement, interface design, level structure, game balance, and original writing. Unless expressly licensed otherwise, these original elements are provided only for this project's noncommercial educational demonstration."],
          },
          {
            title: "Rights relating to Palworld",
            paragraphs: ["Rights in Palworld, its Pal characters, names, images, related trademarks, and setting belong to Pocketpair, Inc. and the respective rights holders. This project does not claim ownership of that third-party content or claim to have received official authorization."],
          },
          {
            title: "Data and asset sources",
            items: [
              "Names and Paldeck data: Pal names, Paldeck numbers, and public reference information were checked against paldb.cc.",
              "Character images: Current runtime assets are primarily sourced from public file pages on Palworld Wiki; individual sources are recorded in the asset manifest.",
              "Music and sound effects: Sources include OpenGameArt and Kenney and are used under CC0 / public-domain terms.",
              "Display font: Lilita One is bundled locally under the SIL Open Font License 1.1.",
            ],
          },
          {
            title: "Avoiding official confusion and rights concerns",
            paragraphs: ["This project is not intended to infringe or replace any right holder's work and will not be distributed as an official product. Derivative-work guidelines are not a legal guarantee that a particular work is non-infringing. If a right holder believes any content is used improperly, the developer will review the concern and, where necessary, correct, replace, remove, or stop distributing that content."],
          },
        ],
      },
    },
  },
  "ja-JP": {
    backLabel: "設定に戻る",
    navLabel: "法的情報ページ",
    effectiveDate: "発効日・最終更新日：2026年8月8日",
    footnote: "非公式・非営利の『Palworld』ファンメイド教育デモプロジェクトです。",
    pages: {
      privacy: {
        title: "プライバシーポリシー",
        kicker: "PRIVACY POLICY",
        counter: "PRIV",
        summary: "匿名の利用統計は初期状態でオフです。利用者が明示的に有効化した場合のみ、最小限の起動・流入データを送信します。",
        sections: [
          {
            title: "任意の匿名利用統計",
            paragraphs: ["本アプリはアカウント登録を必要とせず、氏名、メールアドレス、電話番号、連絡先、写真、正確な位置情報、支払情報、広告識別子を要求しません。「匿名の利用データ」は初期状態でオフで、有効化後のみ GameAnalytics に接続します。"],
          },
          {
            title: "統計データと利用目的",
            paragraphs: ["有効化すると、ランダムに生成された匿名端末 ID、セッション開始と継続時間、分析上の初回起動、ゲーム開始、アプリのバージョン、言語、分類済み流入元、ブラウザ・OS・端末カテゴリ・接続種別などの基本技術情報を送信します。GameAnalytics はリクエスト元 IP からおおよその国・地域を推定します。これらのデータは、同意した利用者の規模、おおよその地域分布、利用状況、チャネル効果、今後のゲーム宣伝計画を把握する集計ダッシュボードの作成にのみ GameAnalytics を通じて使用し、個人向け広告や個別プロファイリングには使用しません。氏名、連絡先、正確な位置情報、支払情報などの機微な情報を意図的に要求・送信せず、ゲームセーブ、完全な URL、検索語、広告識別子も送信しません。GameAnalytics ApS および関連会社 GameAnalytics Limited がサービス提供者として処理し、国際移転が発生する場合があります。"],
          },
          {
            title: "端末内にのみ保存されるゲームデータ",
            paragraphs: [
              "進行状況を保存するため、設定、ステージの進行、実績、未完了のプレイデータをブラウザのローカルストレージまたはデスクトップアプリのローカルデータ領域に保存します。アプリケーションコードはこれらのデータを現在の端末内に保持し、開発者のサーバーへアップロードしません。",
              "ブラウザのサイトデータを消去する、デスクトップアプリのデータを消去する、またはアプリをアンインストールすることで、該当する記録を削除できます。",
            ],
          },
          {
            title: "ウェブアクセスとホスティング",
            paragraphs: ["ウェブ版はゲームのコード、画像、フォント、音声を現在のサイトからのみ読み込み、Google Fonts へフォントを要求しません。セキュリティと可用性のため、ホスティング事業者やコンテンツ配信ネットワークが基本的なアクセスログを処理する場合があります。これは、個人の識別、追跡、またはプロファイリングを目的とした本アプリのコードによる収集ではありません。"],
          },
          {
            title: "同意の取り消しと外部リンク",
            paragraphs: ["設定から「匿名の利用データ」をいつでもオフにできます。オフ後は新しい統計イベントを送信しません。著作権ページの外部リンクは、利用者が自ら開いた場合にのみ第三者サイトへ接続します。"],
          },
        ],
      },
      terms: {
        title: "利用規約",
        kicker: "TERMS OF SERVICE",
        counter: "TOS",
        summary: "本ゲームは、非営利の教育デモおよび個人での娯楽のためにのみ提供されます。本ゲームまたはそのコンテンツを商業目的で利用することはできません。",
        sections: [
          {
            title: "規約への同意",
            paragraphs: [
              "『PalCraft』へアクセスし、実行し、またはダウンロードすることで、本規約に同意したものとみなされます。同意できない場合は、本ゲームの利用を中止してください。",
              "本規約への同意またはプレイの継続は、匿名分析への同意を意味しません。初回起動時の案内で「同意して有効化」を明示的に選択した場合に限り、GameAnalytics を通じて利用規模、おおよその地域分布、チャネル効果、今後の宣伝計画のための集計ダッシュボードを作成します。",
            ],
          },
          {
            title: "許可される利用",
            paragraphs: ["個人での娯楽、授業での紹介、学習交流、ソフトウェア開発教育、非営利研究のために無料で利用できます。開発者は本ゲームの料金を受け取らず、広告、アプリ内課金、スポンサー、寄付への導線も設けていません。"],
          },
          {
            title: "禁止される利用",
            items: [
              "本ゲームの販売、有料配布、貸与、広告掲載、スポンサー獲得、有料サービスへの誘導、その他の営利目的での利用は禁止します。",
              "Pocketpair が制作、許諾、承認、または運営していると示唆したり、公式製品として表示したりすることは禁止します。",
              "個人または第三者の著作権、商標権、プライバシーその他の法的権利を侵害する方法で利用することは禁止します。",
            ],
          },
          {
            title: "二次創作と免責事項",
            paragraphs: ["本プロジェクトは、Pocketpair の二次創作ガイドラインを遵守する意図で制作された非公式ファン作品です。同ガイドラインは、特定の作品に対する許諾、保証、または公式の承認を意味するものではありません。本ゲームは無料かつ「現状有姿」で提供され、継続的な提供、無欠陥、特定目的への適合性を保証しません。"],
          },
        ],
      },
      copyright: {
        title: "著作権と出典",
        kicker: "COPYRIGHT & SOURCES",
        counter: "©",
        notice: true,
        summary: "『PalCraft』は、教育デモを目的とする非公式・非営利の『Palworld』ファンプロジェクトです。Pocketpair との提携、許諾、スポンサー関係、または推奨関係はありません。",
        sections: [
          {
            title: "プロジェクト独自の部分",
            paragraphs: ["本プロジェクトは、ウェブおよびデスクトップアプリのコード、合成ゲームの構成、インターフェースデザイン、ステージ構成、ゲームバランス、独自の文章を個別に実装しています。別途明示的な許諾がある場合を除き、これらの独自部分は本プロジェクトの非営利教育デモのためにのみ提供されます。"],
          },
          {
            title: "『Palworld』に関する権利",
            paragraphs: ["『Palworld』、パルのキャラクター、名称、画像、関連商標および世界観に関する権利は、Pocketpair, Inc. および各権利者に帰属します。本プロジェクトはこれら第三者コンテンツの所有権を主張せず、公式の許諾を受けたとも主張しません。"],
          },
          {
            title: "資料・素材の出典",
            items: [
              "名称とパル図鑑資料：パルの名称、図鑑番号、確認用の公開情報は paldb.cc を参照しています。",
              "キャラクター画像：現在のランタイム素材は主に Palworld Wiki の公開ファイルページを出典とし、個別の出典は素材マニフェストに記録しています。",
              "音楽と効果音：OpenGameArt および Kenney の素材を含み、CC0 / パブリックドメインの条件に基づいて使用しています。",
              "表示用フォント：Lilita One を SIL Open Font License 1.1 に基づいてアプリ内に同梱しています。",
            ],
          },
          {
            title: "公式との混同防止と権利に関する連絡",
            paragraphs: ["本プロジェクトは権利者の作品を侵害または代替する意図を持たず、公式製品として配布しません。二次創作ガイドラインは、個別の作品が権利侵害に当たらないことを法的に保証するものではありません。権利者から不適切な利用について連絡があった場合、開発者は内容を確認し、必要に応じて修正、差し替え、削除、または配布停止を行います。"],
          },
        ],
      },
    },
  },
};

const pageOrder: readonly LegalPageId[] = ["privacy", "terms", "copyright"];

export function LegalPage({ page, language, onBack, onNavigate }: LegalPageProps) {
  const locale = legalCopy[language];
  const meta = locale.pages[page];

  return (
    <section className="mobile-page page-surface scroll-page in-app-legal" lang={language}>
      <header className="page-header">
        <button type="button" className="back-button" onClick={onBack} aria-label={locale.backLabel}>
          <img className="ui-icon" src="/assets/ui/generated/back.png" alt="" />
        </button>
        <div><h1>{meta.title}</h1><span>{meta.kicker}</span></div>
        <div className="page-counter">{meta.counter}</div>
      </header>

      <article className="in-app-legal__body">
        <p className={`in-app-legal__summary${meta.notice ? " in-app-legal__summary--notice" : ""}`}>{meta.summary}</p>
        <p className="in-app-legal__date">{locale.effectiveDate}</p>

        {meta.sections.map((section, index) => (
          <section className="in-app-legal__section" key={section.title}>
            <h2><span>{String(index + 1).padStart(2, "0")}</span>{section.title}</h2>
            {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            {section.items && <ul>{section.items.map((item) => <li key={item}>{item}</li>)}</ul>}
          </section>
        ))}

        <nav className="in-app-legal__nav" aria-label={locale.navLabel}>
          {pageOrder.map((target) => (
            <button
              type="button"
              key={target}
              aria-current={target === page ? "page" : undefined}
              onClick={() => onNavigate(target)}
            >
              {locale.pages[target].title}
            </button>
          ))}
        </nav>
        <small className="in-app-legal__footnote">{locale.footnote}</small>
      </article>
    </section>
  );
}
