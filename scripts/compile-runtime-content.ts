import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { AssetManifestSchema } from "../src/content/assetSchemas";
import { canonicalJson } from "../src/content/canonicalJson";
import { buildContentReport } from "../src/content/contentReport";
import { gameContent } from "../src/content/gameContent";
import { RuntimeContentPayloadSchema, RuntimeContentSchema } from "../src/content/runtimeContent";

const outputArgumentIndex = Bun.argv.indexOf("--output");
const outputPath = resolve(outputArgumentIndex >= 0 ? Bun.argv[outputArgumentIndex + 1] : "public/content/runtime-content.json");
const reportArgumentIndex = Bun.argv.indexOf("--report");
const reportPath = resolve(reportArgumentIndex >= 0 ? Bun.argv[reportArgumentIndex + 1] : join(dirname(outputPath), "content-report.json"));
const payload = RuntimeContentPayloadSchema.parse({
  schemaVersion: 1,
  contentVersion: gameContent.version,
  routes: gameContent.routes,
  scenes: gameContent.scenes,
});
const contentHash = createHash("sha256").update(canonicalJson(payload)).digest("hex");
const artifact = RuntimeContentSchema.parse({ ...payload, contentHash });

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(artifact, null, 2)}\n`, "utf8");
const assetManifestFile = Bun.file(resolve("public/assets/pals/asset-manifest.json"));
const assetManifest = await assetManifestFile.exists()
  ? AssetManifestSchema.parse(await assetManifestFile.json())
  : null;
const assetSpeciesIds = new Set(assetManifest?.entries.map((entry) => entry.speciesId) ?? []);
const report = buildContentReport(gameContent.version, gameContent.routes, gameContent.scenes, assetSpeciesIds);
await mkdir(dirname(reportPath), { recursive: true });
await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.log(`Compiled runtime content ${artifact.contentVersion} · ${artifact.routes.length} routes · ${artifact.scenes.length} scenes · ${contentHash.slice(0, 12)}`);
console.log(`Wrote content report ${reportPath}`);
