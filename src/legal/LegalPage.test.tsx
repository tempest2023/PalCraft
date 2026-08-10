import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LegalPage, type LegalPageId } from "./LegalPage";

describe("legal pages", () => {
  it.each([
    ["privacy", "zh-CN", "隐私政策"],
    ["terms", "en-US", "Terms of Service"],
    ["copyright", "ja-JP", "著作権と出典"],
  ] as const)("renders %s in %s without document navigation links", (page, language, title) => {
    const markup = renderToStaticMarkup(
      <LegalPage
        page={page as LegalPageId}
        language={language}
        onBack={() => undefined}
        onNavigate={() => undefined}
      />,
    );

    expect(markup).toContain(`<h1>${title}</h1>`);
    expect(markup).not.toContain('href="/privacy/"');
    expect(markup).not.toContain('href="/terms/"');
    expect(markup).not.toContain('href="/copyright/"');
  });

  it("keeps analytics consent separate from accepting the terms", () => {
    const terms = renderToStaticMarkup(
      <LegalPage page="terms" language="en-US" onBack={() => undefined} onNavigate={() => undefined} />,
    );
    const privacy = renderToStaticMarkup(
      <LegalPage page="privacy" language="en-US" onBack={() => undefined} onNavigate={() => undefined} />,
    );

    expect(terms).toContain("continuing to play does not constitute consent");
    expect(privacy).toContain("future game-promotion planning");
    expect(privacy).toContain("not used for personalized advertising");
  });
});
