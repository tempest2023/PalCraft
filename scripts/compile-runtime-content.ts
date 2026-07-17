import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { canonicalJson } from "../src/content/canonicalJson";
import { gameContent } from "../src/content/gameContent";
import { RuntimeContentPayloadSchema, RuntimeContentSchema } from "../src/content/runtimeContent";

const outputArgumentIndex = Bun.argv.indexOf("--output");
const outputPath = resolve(outputArgumentIndex >= 0 ? Bun.argv[outputArgumentIndex + 1] : "public/content/runtime-content.json");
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
console.log(`Compiled runtime content ${artifact.contentVersion} · ${artifact.routes.length} routes · ${artifact.scenes.length} scenes · ${contentHash.slice(0, 12)}`);
