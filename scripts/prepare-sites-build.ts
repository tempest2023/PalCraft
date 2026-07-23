import { cp, mkdir, readdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const projectRoot = fileURLToPath(new URL("..", import.meta.url));
const distRoot = resolve(projectRoot, "dist");
const workerOutput = resolve(distRoot, "palcraft");
const clientOutput = resolve(distRoot, "client");
const serverOutput = resolve(distRoot, "server");
const staticOutput = resolve(distRoot, "static");
const metadataOutput = resolve(distRoot, ".openai");
const clientEntries = await readdir(clientOutput);

await Promise.all([
  rm(serverOutput, { recursive: true, force: true }),
  rm(staticOutput, { recursive: true, force: true }),
  rm(metadataOutput, { recursive: true, force: true }),
  ...clientEntries.map((entry) => rm(resolve(distRoot, entry), { recursive: true, force: true })),
]);

await Promise.all([
  mkdir(serverOutput, { recursive: true }),
  mkdir(metadataOutput, { recursive: true }),
]);

await Promise.all([
  cp(resolve(workerOutput, "index.js"), resolve(serverOutput, "index.js")),
  cp(resolve(workerOutput, "wrangler.json"), resolve(serverOutput, "wrangler.json")),
  cp(clientOutput, staticOutput, { recursive: true }),
  ...clientEntries.map((entry) => (
    cp(resolve(clientOutput, entry), resolve(distRoot, entry), { recursive: true })
  )),
  cp(resolve(projectRoot, ".openai", "hosting.json"), resolve(metadataOutput, "hosting.json")),
]);
