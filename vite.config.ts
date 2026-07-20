import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

declare const process: { env: Record<string, string | undefined> };

const host = process.env.TAURI_DEV_HOST;
const seoDescription = "免费在线游玩《合成空涡龙》：投掷帕鲁、碰撞合成、完成远征订单，解锁草原、海岛、雪山、火山等十种生态与多条进化路线。支持手机、平板和电脑浏览器。";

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

function seoPlugin(siteUrl: string | undefined): Plugin {
  const imagePath = "/assets/pals/mammorest/home-hero-v2.png";
  const canonicalUrl = siteUrl ? `${siteUrl}/` : undefined;
  const imageUrl = siteUrl ? `${siteUrl}${imagePath}` : undefined;

  return {
    name: "palcraft-seo",
    transformIndexHtml() {
      if (!canonicalUrl || !imageUrl) return [];

      const structuredData = {
        "@context": "https://schema.org",
        "@type": ["VideoGame", "WebApplication"],
        name: "合成空涡龙",
        alternateName: "PalCraft",
        description: seoDescription,
        url: canonicalUrl,
        image: imageUrl,
        applicationCategory: "GameApplication",
        operatingSystem: "Web Browser, Android, iOS, Windows, macOS",
        browserRequirements: "Requires JavaScript and WebGL",
        genre: ["合成游戏", "休闲游戏", "益智游戏"],
        inLanguage: "zh-CN",
        isAccessibleForFree: true,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "CNY",
        },
        publisher: {
          "@type": "Organization",
          name: "PalCraft",
          logo: `${siteUrl}/assets/branding/game-icon.png`,
        },
      };

      return [
        { tag: "link", attrs: { rel: "canonical", href: canonicalUrl }, injectTo: "head" },
        { tag: "meta", attrs: { property: "og:url", content: canonicalUrl }, injectTo: "head" },
        { tag: "meta", attrs: { property: "og:image", content: imageUrl }, injectTo: "head" },
        { tag: "meta", attrs: { property: "og:image:width", content: "1024" }, injectTo: "head" },
        { tag: "meta", attrs: { property: "og:image:height", content: "1024" }, injectTo: "head" },
        { tag: "meta", attrs: { name: "twitter:image", content: imageUrl }, injectTo: "head" },
        { tag: "script", attrs: { type: "application/ld+json" }, children: JSON.stringify(structuredData), injectTo: "head" },
      ];
    },
    generateBundle() {
      const robots = [
        "User-agent: *",
        "Allow: /",
        canonicalUrl ? `Sitemap: ${canonicalUrl}sitemap.xml` : undefined,
        "",
      ].filter((line): line is string => line !== undefined).join("\n");
      this.emitFile({ type: "asset", fileName: "robots.txt", source: robots });

      if (!canonicalUrl || !imageUrl) return;
      const sitemap = [
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>",
        "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\" xmlns:image=\"http://www.google.com/schemas/sitemap-image/1.1\">",
        "  <url>",
        `    <loc>${escapeXml(canonicalUrl)}</loc>`,
        "    <image:image>",
        `      <image:loc>${escapeXml(imageUrl)}</image:loc>`,
        "      <image:title>合成空涡龙游戏中的森猛犸与风起之岛</image:title>",
        "    </image:image>",
        "  </url>",
        "</urlset>",
        "",
      ].join("\n");
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemap });
    },
  };
}

function sitesHostingPlugin(): Plugin {
  const workerSource = `const worker = {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    if (response.status !== 404 || request.method !== "GET") return response;

    const accept = request.headers.get("accept") ?? "";
    if (!accept.includes("text/html")) return response;

    const indexUrl = new URL("/index.html", request.url);
    return env.ASSETS.fetch(new Request(indexUrl, request));
  },
};

export default worker;
`;

  let root = process.cwd();

  return {
    name: "palcraft-sites-hosting",
    apply: "build",
    configResolved(config) {
      root = config.root;
    },
    async buildStart() {
      await rm(resolve(root, "dist"), { recursive: true, force: true });
    },
    async closeBundle() {
      const serverDirectory = resolve(root, "dist", "server");
      const metadataDirectory = resolve(root, "dist", ".openai");
      await mkdir(serverDirectory, { recursive: true });
      await mkdir(metadataDirectory, { recursive: true });
      await writeFile(resolve(serverDirectory, "index.js"), workerSource);
      await cp(resolve(root, ".openai", "hosting.json"), resolve(metadataDirectory, "hosting.json"));
    },
  };
}

// https://vite.dev/config/
export default defineConfig(async () => ({
  plugins: [react(), seoPlugin(resolveSiteUrl()), sitesHostingPlugin()],
  build: {
    outDir: "dist/static",
    chunkSizeWarningLimit: 550,
    rollupOptions: {
      output: {
        manualChunks: {
          rendering: ["three"],
          physics: ["matter-js"],
          interface: ["react", "react-dom", "zustand", "zod"],
        },
      },
    },
  },

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));
