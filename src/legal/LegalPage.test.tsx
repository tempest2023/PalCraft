import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LegalPage, type LegalPageId } from "./LegalPage";

describe("legal pages", () => {
  it.each([
    ["privacy", "隐私政策"],
    ["terms", "服务条款"],
    ["copyright", "版权与来源"],
  ] as const)("renders %s as an in-app page without document navigation links", (page, title) => {
    const markup = renderToStaticMarkup(
      <LegalPage page={page as LegalPageId} onBack={() => undefined} onNavigate={() => undefined} />,
    );

    expect(markup).toContain(`<h1>${title}</h1>`);
    expect(markup).not.toContain('href="/privacy/"');
    expect(markup).not.toContain('href="/terms/"');
    expect(markup).not.toContain('href="/copyright/"');
  });
});
