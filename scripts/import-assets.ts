import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, writeFile } from "node:fs/promises";
import { basename, extname, join, relative, resolve } from "node:path";
import { imageSize } from "image-size";
import { AssetManifestSchema, type AssetManifest } from "../src/content/assetSchemas";
import { inspectGlb, inspectGltfJson, modelBudgetErrors } from "../src/content/modelInspector";
import { SourcePalSnapshotSchema } from "../src/content/sourceSchemas";

type SourceType = "official-game-open" | "pal-db" | "pal-wiki";

function option(name: string) {
  const index = Bun.argv.indexOf(name);
  return index >= 0 ? Bun.argv[index + 1] : undefined;
}

function normalizeSpeciesId(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function hashFiles(paths: string[]) {
  const hash = createHash("sha256");
  for (const path of paths.sort()) hash.update(new Uint8Array(await Bun.file(path).arrayBuffer()));
  return hash.digest("hex");
}

async function copyTextureAsset(source: string, target: string) {
  if (extname(source).toLowerCase() !== ".png") {
    await copyFile(source, target);
    return;
  }

  const sanitizer = Bun.spawn([
    "python3",
    "scripts/sanitize-png-alpha.py",
    source,
    target,
  ], { cwd: process.cwd(), stdout: "inherit", stderr: "inherit" });
  const exitCode = await sanitizer.exited;
  if (exitCode !== 0) throw new Error(`PNG alpha sanitizer exited with code ${exitCode}: ${source}`);
}

const inputOption = option("--input");
const outputOption = option("--output") ?? "public/assets/pals";
const sourceType = (option("--source") ?? "official-game-open") as SourceType;
const revision = option("--revision") ?? new Date().toISOString().slice(0, 10);

if (!inputOption) {
  console.error("Usage: bun scripts/import-assets.ts --input <directory> [--output public/assets/pals] [--source official-game-open|pal-db|pal-wiki] [--revision version]");
  process.exit(1);
}

if (!(["official-game-open", "pal-db", "pal-wiki"] as string[]).includes(sourceType)) {
  console.error(`Unsupported --source: ${sourceType}`);
  process.exit(1);
}

const inputDirectory = resolve(inputOption);
const outputDirectory = resolve(outputOption);
const importedAt = new Date().toISOString();
const entries: AssetManifest["entries"] = [];
const sources: AssetManifest["sources"] = [];
const speciesDirectories = (await readdir(inputDirectory, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .sort((a, b) => a.name.localeCompare(b.name));

for (const directory of speciesDirectories) {
  const speciesId = normalizeSpeciesId(directory.name);
  if (!speciesId) continue;
  const sourceDirectory = join(inputDirectory, directory.name);
  const files = (await readdir(sourceDirectory, { withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => join(sourceDirectory, entry.name));
  const modelSource = files.find((path) => basename(path).toLowerCase() === "model.glb")
    ?? files.find((path) => basename(path).toLowerCase() === "model.gltf")
    ?? files.find((path) => [".glb", ".gltf"].includes(extname(path).toLowerCase()));
  const textureSource = files.find((path) => [".png", ".webp", ".jpg", ".jpeg"].includes(extname(path).toLowerCase()));
  const sourceMetadataPath = files.find((path) => basename(path).toLowerCase() === "source.json");
  let sourceMetadata: { upstreamPath?: string; upstreamVersion?: string } = {};
  if (sourceMetadataPath) {
    try {
      const parsed = JSON.parse(await Bun.file(sourceMetadataPath).text()) as Record<string, unknown>;
      sourceMetadata = {
        upstreamPath: typeof parsed.upstreamPath === "string" ? parsed.upstreamPath : undefined,
        upstreamVersion: typeof parsed.upstreamVersion === "string" ? parsed.upstreamVersion : undefined,
      };
    } catch {
      throw new Error(`Cannot parse source metadata: ${sourceMetadataPath}`);
    }
  }
  if (!modelSource && !textureSource) {
    console.warn(`Skipping ${directory.name}: no supported model or texture`);
    continue;
  }

  const targetDirectory = join(outputDirectory, speciesId);
  await mkdir(targetDirectory, { recursive: true });
  const copiedSources: string[] = [];
  let model: AssetManifest["entries"][number]["model"];
  let texture: AssetManifest["entries"][number]["texture"];

  if (modelSource) {
    const extension = extname(modelSource).toLowerCase();
    const filename = `model${extension}`;
    const modelFile = Bun.file(modelSource);
    const inspection = extension === ".glb"
      ? inspectGlb(new Uint8Array(await modelFile.arrayBuffer()))
      : inspectGltfJson(await modelFile.text(), modelFile.size);
    const budgetErrors = modelBudgetErrors(inspection);
    if (budgetErrors.length > 0) throw new Error(`Model ${speciesId} exceeds runtime budget: ${budgetErrors.join("; ")}`);
    await copyFile(modelSource, join(targetDirectory, filename));
    copiedSources.push(modelSource);
    model = {
      url: `/assets/pals/${speciesId}/${filename}`,
      lods: [],
      byteLength: inspection.byteLength,
      triangleCount: inspection.triangleCount,
      nodeCount: inspection.nodeCount,
      meshCount: inspection.meshCount,
      materialCount: inspection.materialCount,
      textureCount: inspection.textureCount,
      boneCount: inspection.boneCount,
      animationNames: inspection.animationNames,
    };
  }

  if (textureSource) {
    const extension = extname(textureSource).toLowerCase();
    const filename = `portrait${extension}`;
    const targetPath = join(targetDirectory, filename);
    const buffer = new Uint8Array(await Bun.file(textureSource).arrayBuffer());
    const dimensions = imageSize(buffer);
    if (!dimensions.width || !dimensions.height) throw new Error(`Cannot read image size: ${textureSource}`);
    await copyTextureAsset(textureSource, targetPath);
    copiedSources.push(targetPath);
    texture = {
      url: `/assets/pals/${speciesId}/${filename}`,
      width: dimensions.width,
      height: dimensions.height,
      anchor: [0.5, 0.5],
      visualBounds: [0, 0, 1, 1],
    };
  }

  const sourceRevision = sourceMetadata.upstreamVersion ?? revision;
  const sourceId = `${sourceType}:${speciesId}:${sourceRevision}`;
  entries.push({
    speciesId,
    revision: sourceRevision,
    model,
    texture,
    sourceRef: sourceId,
    contentHash: await hashFiles(copiedSources),
  });
  sources.push({
    id: sourceId,
    type: sourceType,
    upstreamPath: sourceMetadata.upstreamPath ?? (relative(process.cwd(), sourceDirectory) || basename(sourceDirectory)),
    upstreamVersion: sourceRevision,
    importedAt,
  });
}

const manifest = AssetManifestSchema.parse({ schemaVersion: 1, generatedAt: importedAt, entries, sources });
await mkdir(outputDirectory, { recursive: true });
await writeFile(join(outputDirectory, "asset-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
const sourceSnapshotFile = Bun.file(join(inputDirectory, "source-snapshot.json"));
if (await sourceSnapshotFile.exists()) {
  const snapshot = SourcePalSnapshotSchema.parse(await sourceSnapshotFile.json());
  if (snapshot.provider !== sourceType) throw new Error(`Source snapshot provider ${snapshot.provider} does not match --source ${sourceType}`);
  const snapshotDirectory = join(outputDirectory, "source-snapshots");
  const safeRevision = revision.replace(/[^a-zA-Z0-9._-]+/g, "-");
  await mkdir(snapshotDirectory, { recursive: true });
  await writeFile(join(snapshotDirectory, `${sourceType}-${safeRevision}.json`), `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
}
const atlasBuilder = Bun.spawn([
  "python3",
  "scripts/build-texture-atlas.py",
  "--input",
  outputDirectory,
], { cwd: process.cwd(), stdout: "inherit", stderr: "inherit" });
const atlasExitCode = await atlasBuilder.exited;
if (atlasExitCode !== 0) throw new Error(`Texture atlas builder exited with code ${atlasExitCode}`);
console.log(`Imported ${entries.length} Pal asset packages into ${relative(process.cwd(), outputDirectory)}`);
