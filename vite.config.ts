import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

declare const process: { env: Record<string, string | undefined> };

const supportedLanguages = ["zh-CN", "ja-JP", "en-US"] as const;
const legalPagePaths = [
  "/privacy/",
  "/terms/",
  "/copyright/",
  "/en/privacy/",
  "/en/terms/",
  "/en/copyright/",
  "/ja/privacy/",
  "/ja/terms/",
  "/ja/copyright/",
] as const;
type Language = (typeof supportedLanguages)[number];

interface BuildSeoContent {
  path: string;
  ogLocale: string;
  title: string;
  socialTitle: string;
  description: string;
  socialDescription: string;
  imageAlt: string;
  heading: string;
  intro: string;
  loading: string;
  javascriptRequired: string;
  keywords: string[];
  genres: string[];
}

const seoContentByLanguage = JSON.parse(
  readFileSync(new URL("./src/seoLocalization.json", import.meta.url), "utf8"),
) as Record<Language, BuildSeoContent>;

const host = process.env.TAURI_DEV_HOST;
const isTauriFrontend = Boolean(process.env.TAURI_ENV_PLATFORM);
const defaultDevServerPorts = { server: 3003, hmr: 3004 };
const devServerPortsByMode: Record<string, typeof defaultDevServerPorts> = {
  "tauri-pc": { server: 3003, hmr: 3004 },
  "tauri-ios": { server: 3005, hmr: 3006 },
  "tauri-android": { server: 3007, hmr: 3008 },
};

function normalizeSiteUrl(value: string | undefined) {
  if (!value) return undefined;
  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const parsed = new URL(candidate);
    if (!/^https?:$/.test(parsed.protocol)) return undefined;
    return parsed.origin;
  } catch {
    return undefined;
  }
}

function resolveSiteUrl() {
  const environment = process.env;
  return normalizeSiteUrl(
    environment.SITE_URL
      ?? environment.VITE_SITE_URL
      ?? environment.VERCEL_PROJECT_PRODUCTION_URL
      ?? (environment.VERCEL_ENV === "production" ? environment.VERCEL_URL : undefined),
  );
}

function escapeXml(value: string) {
  return value.replace(/[<>&'\"]/g, (character) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    "\"": "&quot;",
  })[character] ?? character);
}

function escapeHtml(value: string) {
  return value.replace(/[<>&"']/g, (character) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "\"": "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function replaceSeoAttribute(html: string, marker: string, attribute: string, value: string) {
  const tagPattern = new RegExp(`<[^>]+data-seo=["']${escapeRegExp(marker)}["'][^>]*>`, "gi");
  return html.replace(tagPattern, (tag) => {
    const attributePattern = new RegExp(`\\s${escapeRegExp(attribute)}=["'][^"']*["']`, "i");
    const replacement = ` ${attribute}="${escapeHtml(value)}"`;
    return attributePattern.test(tag)
      ? tag.replace(attributePattern, replacement)
      : tag.replace(/\s*\/?>$/, (ending) => `${replacement}${ending}`);
  });
}

function replaceSeoText(html: string, marker: string, tagName: string, value: string) {
  const pattern = new RegExp(
    `(<${tagName}[^>]+data-seo=["']${escapeRegExp(marker)}["'][^>]*>)[\\s\\S]*?(</${tagName}>)`,
    "i",
  );
  return html.replace(pattern, `$1${escapeHtml(value)}$2`);
}

function replaceSeoScript(html: string, marker: string, value: string) {
  const pattern = new RegExp(
    `(<script[^>]+data-seo=["']${escapeRegExp(marker)}["'][^>]*>)[\\s\\S]*?(</script>)`,
    "i",
  );
  return html.replace(pattern, `$1${value.replace(/</g, "\\u003c")}$2`);
}

function localizedUrl(siteUrl: string, language: Language) {
  return new URL(seoContentByLanguage[language].path, `${siteUrl}/`).href;
}

function structuredData(siteUrl: string, language: Language, imageUrl: string) {
  const content = seoContentByLanguage[language];
  return {
    "@context": "https://schema.org",
    "@type": ["VideoGame", "WebApplication"],
    name: content.heading,
    alternateName: "PalCraft",
    description: content.description,
    url: localizedUrl(siteUrl, language),
    image: imageUrl,
    keywords: content.keywords.join(", "),
    applicationCategory: "GameApplication",
    operatingSystem: "Web Browser, Android, iOS, Windows, macOS",
    browserRequirements: "Requires JavaScript and WebGL",
    genre: content.genres,
    inLanguage: language,
    availableLanguage: supportedLanguages,
    isAccessibleForFree: true,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    publisher: {
      "@type": "Organization",
      name: "PalCraft",
      logo: `${siteUrl}/assets/branding/game-icon.png`,
    },
  };
}

function localizeHtml(html: string, language: Language, siteUrl: string | undefined, imagePath: string) {
  const content = seoContentByLanguage[language];
  let localized = html
    .replace(/<html\b([^>]*?)\blang=["'][^"']*["']([^>]*)>/i, `<html$1lang="${language}"$2>`)
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(content.title)}</title>`);

  for (const [marker, value] of [
    ["description", content.description],
    ["og-locale", content.ogLocale],
    ["social-title", content.socialTitle],
    ["social-description", content.socialDescription],
    ["image-alt", content.imageAlt],
    ["twitter-title", content.socialTitle],
    ["twitter-description", content.socialDescription],
  ] as const) localized = replaceSeoAttribute(localized, marker, "content", value);

  localized = replaceSeoAttribute(localized, "bootstrap-image", "alt", content.imageAlt);
  localized = replaceSeoText(localized, "heading", "h1", content.heading);
  localized = replaceSeoText(localized, "intro", "p", content.intro);
  localized = replaceSeoText(localized, "loading", "small", content.loading);
  localized = replaceSeoText(localized, "javascript-required", "p", content.javascriptRequired);

  if (!siteUrl) return localized;
  const pageUrl = localizedUrl(siteUrl, language);
  const imageUrl = `${siteUrl}${imagePath}`;
  localized = replaceSeoAttribute(localized, "canonical", "href", pageUrl);
  localized = replaceSeoAttribute(localized, "og-url", "content", pageUrl);
  localized = replaceSeoScript(
    localized,
    "structured-data",
    JSON.stringify(structuredData(siteUrl, language, imageUrl)),
  );
  return localized;
}

function seoPlugin(siteUrl: string | undefined): Plugin {
  const imagePath = "/assets/pals/mammorest/home-hero-v2.png";
  const imageUrl = siteUrl ? `${siteUrl}${imagePath}` : undefined;

  return {
    name: "palcraft-seo",
    transformIndexHtml(html) {
      const localized = localizeHtml(html, "zh-CN", siteUrl, imagePath);
      if (!siteUrl || !imageUrl) return localized;
      const canonicalUrl = localizedUrl(siteUrl, "zh-CN");
      const alternateLinks = supportedLanguages.map((language) => ({
        tag: "link",
        attrs: { rel: "alternate", hreflang: language, href: localizedUrl(siteUrl, language) },
        injectTo: "head" as const,
      }));

      return {
        html: localized,
        tags: [
          { tag: "link", attrs: { rel: "canonical", href: canonicalUrl, "data-seo": "canonical" }, injectTo: "head" },
          ...alternateLinks,
          { tag: "link", attrs: { rel: "alternate", hreflang: "x-default", href: canonicalUrl }, injectTo: "head" },
          { tag: "meta", attrs: { property: "og:url", content: canonicalUrl, "data-seo": "og-url" }, injectTo: "head" },
          { tag: "meta", attrs: { property: "og:image", content: imageUrl }, injectTo: "head" },
          { tag: "meta", attrs: { property: "og:image:width", content: "1024" }, injectTo: "head" },
          { tag: "meta", attrs: { property: "og:image:height", content: "1024" }, injectTo: "head" },
          { tag: "meta", attrs: { name: "twitter:image", content: imageUrl }, injectTo: "head" },
          {
            tag: "script",
            attrs: { type: "application/ld+json", "data-seo": "structured-data" },
            children: JSON.stringify(structuredData(siteUrl, "zh-CN", imageUrl)),
            injectTo: "head",
          },
        ],
      };
    },
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const rootHtml = bundle["index.html"];
        if (!rootHtml || rootHtml.type !== "asset") return;
        const transformedRoot = String(rootHtml.source);
        rootHtml.source = localizeHtml(transformedRoot, "zh-CN", siteUrl, imagePath);
        for (const language of supportedLanguages) {
          if (language === "zh-CN") continue;
          const path = seoContentByLanguage[language].path.replace(/^\//, "");
          this.emitFile({
            type: "asset",
            fileName: `${path}index.html`,
            source: localizeHtml(transformedRoot, language, siteUrl, imagePath),
          });
        }

        const canonicalUrl = siteUrl ? localizedUrl(siteUrl, "zh-CN") : undefined;
        const robots = [
          "User-agent: *",
          "Allow: /",
          canonicalUrl ? `Sitemap: ${canonicalUrl}sitemap.xml` : undefined,
          "",
        ].filter((line): line is string => line !== undefined).join("\n");
        this.emitFile({ type: "asset", fileName: "robots.txt", source: robots });

        if (!siteUrl || !canonicalUrl || !imageUrl) return;
        const alternateLines = supportedLanguages.map((language) => (
          `    <xhtml:link rel="alternate" hreflang="${language}" href="${escapeXml(localizedUrl(siteUrl, language))}" />`
        ));
        const sitemap = [
          "<?xml version=\"1.0\" encoding=\"UTF-8\"?>",
          "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\" xmlns:image=\"http://www.google.com/schemas/sitemap-image/1.1\" xmlns:xhtml=\"http://www.w3.org/1999/xhtml\">",
          ...supportedLanguages.flatMap((language) => [
            "  <url>",
            `    <loc>${escapeXml(localizedUrl(siteUrl, language))}</loc>`,
            ...alternateLines,
            `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(canonicalUrl)}" />`,
            "    <image:image>",
            `      <image:loc>${escapeXml(imageUrl)}</image:loc>`,
            `      <image:title>${escapeXml(seoContentByLanguage[language].imageAlt)}</image:title>`,
            "    </image:image>",
            "  </url>",
          ]),
          ...legalPagePaths.flatMap((path) => [
            "  <url>",
            `    <loc>${escapeXml(new URL(path, `${siteUrl}/`).href)}</loc>`,
            "  </url>",
          ]),
          "</urlset>",
          "",
        ].join("\n");
        this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemap });
      },
    },
  };
}

// https://vite.dev/config/
export default defineConfig(async ({ command, mode }) => {
  const devServerPorts = devServerPortsByMode[mode] ?? defaultDevServerPorts;

  return {
    plugins: [
      react(),
      seoPlugin(resolveSiteUrl()),
      ...(mode === "test" || (isTauriFrontend && command === "serve") ? [] : [
        cloudflare({
          config: {
            name: "palcraft",
            main: "./worker/index.ts",
            compatibility_date: "2026-05-22",
            assets: {
              binding: "ASSETS",
              not_found_handling: "single-page-application",
            },
          },
        }),
      ]),
    ],
    build: {
      chunkSizeWarningLimit: 550,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes("/node_modules/three/")) return "rendering";
            if (id.includes("/node_modules/matter-js/")) return "physics";
            if (["react", "react-dom", "zustand", "zod"].some((name) => id.includes(`/node_modules/${name}/`))) {
              return "interface";
            }
          },
        },
      },
    },

    // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
    //
    // 1. prevent Vite from obscuring rust errors
    clearScreen: false,
    // 2. tauri expects fixed, platform-specific ports and fails if one is not available
    server: {
      port: devServerPorts.server,
      strictPort: true,
      host: host || "127.0.0.1",
      hmr: {
        protocol: "ws",
        host: host || "127.0.0.1",
        port: devServerPorts.hmr,
      },
      watch: {
        // 3. tell Vite to ignore watching `src-tauri`
        ignored: ["**/src-tauri/**"],
      },
    },
  };
});
