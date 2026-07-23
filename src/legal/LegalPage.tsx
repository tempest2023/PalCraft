import type { ReactNode } from "react";

export type LegalPageId = "privacy" | "terms" | "copyright";

interface LegalPageProps {
  page: LegalPageId;
  onBack: () => void;
  onNavigate: (page: LegalPageId) => void;
}

interface LegalSection {
  title: string;
  content: ReactNode;
}

const pageMeta: Readonly<Record<LegalPageId, {
  title: string;
  kicker: string;
  counter: string;
  summary: string;
  notice?: boolean;
  sections: readonly LegalSection[];
}>> = {
  privacy: {
    title: "隐私政策",
    kicker: "PRIVACY POLICY",
    counter: "PRIV",
    summary: "《合成空涡龙》的应用代码不收集、上传、出售或共享任何个人信息。",
    sections: [
      {
        title: "应用本身不收集什么",
        content: <p>本应用不要求注册账号，不接入广告、用户画像、跨站追踪或第三方统计分析，也不请求姓名、邮箱、电话号码、通讯录、照片、精确位置、支付信息或设备广告标识符。</p>,
      },
      {
        title: "仅保存在设备上的游戏数据",
        content: (
          <>
            <p>为了保存游戏进度，本应用会在浏览器本地存储或桌面应用的本地数据目录中保存设置、关卡进度、成就与未完成对局。这些数据由应用代码留在当前设备，不会上传到开发者服务器。</p>
            <p>清除浏览器网站数据、清除桌面应用数据或卸载应用即可移除相应的本地记录。</p>
          </>
        ),
      },
      {
        title: "网页访问与托管说明",
        content: <p>网页版本只从当前站点加载游戏代码、图片、字体和音频，不会在后台向 Google Fonts 请求字体。托管服务商或内容分发网络可能为保障安全与可用性而处理基础访问日志；这不是本应用代码用于识别、跟踪或建立用户画像的数据收集。</p>,
      },
      {
        title: "外部链接与政策更新",
        content: <p>版权页中的外部来源链接仅在你主动打开后才会访问第三方网站。如果未来增加账号、云存档、统计分析或其他会处理个人信息的功能，本政策会在功能启用前更新。</p>,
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
        content: <p>访问、运行或下载《合成空涡龙》即表示你同意遵守本条款。如果你不同意，请停止使用本游戏。</p>,
      },
      {
        title: "允许的用途",
        content: <p>你可以免费将本游戏用于个人娱乐、课堂展示、学习交流、软件开发教学和非商业研究。开发者不通过本游戏收取费用，也未接入广告、内购、赞助或捐赠入口。</p>,
      },
      {
        title: "禁止的用途",
        content: (
          <ul>
            <li>不得出售、收费分发、出租本游戏，或利用本游戏投放广告、拉取赞助、引导付费及开展其他营利活动。</li>
            <li>不得暗示本游戏由 Pocketpair 制作、授权、认可或运营，也不得将其包装成官方产品。</li>
            <li>不得利用本游戏侵犯任何个人、组织或第三方的著作权、商标权、隐私权及其他合法权利。</li>
          </ul>
        ),
      },
      {
        title: "二次创作与免责声明",
        content: <p>本项目以非官方同人作品形式制作，并以遵守 Pocketpair 的二次创作准则为前提。该准则不构成对具体作品的授权、保证或官方认可。本游戏按“现状”免费提供，不承诺持续可用、无错误或适合特定用途。</p>,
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
        content: <p>本项目自行实现了网页与桌面应用代码、合成玩法编排、界面设计、关卡结构、数值平衡和原创文字。除另有明确许可外，这些原创部分仅供本项目的非商业教育示范使用。</p>,
      },
      {
        title: "《Palworld》相关权利",
        content: <p>《Palworld》、帕鲁角色、名称、图像及相关商标和世界观元素的权利归 Pocketpair, Inc. 及相应权利人所有。本项目不主张拥有这些第三方内容，也不声称获得官方授权。</p>,
      },
      {
        title: "资料与素材来源",
        content: (
          <ul>
            <li><strong>名称与图鉴资料：</strong>帕鲁名称、图鉴编号及用于核对的公开资料参考 paldb.cc。</li>
            <li><strong>角色图像：</strong>当前运行素材主要取自 Palworld Wiki 的公开文件页，逐项来源记录在素材清单中。</li>
            <li><strong>音乐与音效：</strong>来自 OpenGameArt 与 Kenney，按 CC0 / 公有领域条款使用。</li>
            <li><strong>标题字体：</strong>Lilita One 按 SIL Open Font License 1.1 随应用本地提供。</li>
          </ul>
        ),
      },
      {
        title: "无官方混淆与权利反馈",
        content: <p>本项目无意侵犯或替代任何权利人的作品，也不会以官方产品名义传播。二次创作准则并不是对具体作品“不侵权”的法律保证；如权利人认为某项内容使用不当，开发者会核查并在必要时更正、替换、下架或停止分发相关内容。</p>,
      },
    ],
  },
};

const pageOrder: readonly LegalPageId[] = ["privacy", "terms", "copyright"];

export function LegalPage({ page, onBack, onNavigate }: LegalPageProps) {
  const meta = pageMeta[page];

  return (
    <section className="mobile-page page-surface scroll-page in-app-legal">
      <header className="page-header">
        <button type="button" className="back-button" onClick={onBack} aria-label="返回设置">
          <img className="ui-icon" src="/assets/ui/generated/back.png" alt="" />
        </button>
        <div><h1>{meta.title}</h1><span>{meta.kicker}</span></div>
        <div className="page-counter">{meta.counter}</div>
      </header>

      <article className="in-app-legal__body">
        <p className={`in-app-legal__summary${meta.notice ? " in-app-legal__summary--notice" : ""}`}>{meta.summary}</p>
        <p className="in-app-legal__date">生效及最近更新日期：2026 年 7 月 23 日</p>

        {meta.sections.map((section, index) => (
          <section className="in-app-legal__section" key={section.title}>
            <h2><span>{String(index + 1).padStart(2, "0")}</span>{section.title}</h2>
            {section.content}
          </section>
        ))}

        <nav className="in-app-legal__nav" aria-label="法律页面">
          {pageOrder.map((target) => (
            <button
              type="button"
              key={target}
              aria-current={target === page ? "page" : undefined}
              onClick={() => onNavigate(target)}
            >
              {pageMeta[target].title}
            </button>
          ))}
        </nav>
        <small className="in-app-legal__footnote">非官方、非商业的《Palworld》同人教育示范项目。</small>
      </article>
    </section>
  );
}
