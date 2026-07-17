import { mkdir, readdir, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join, resolve } from "node:path";
import { inspectGlb, inspectGltfJson, modelBudgetErrors } from "../src/content/modelInspector";

function option(name: string) {
  const index = Bun.argv.indexOf(name);
  return index >= 0 ? Bun.argv[index + 1] : undefined;
}

const input = option("--input");
if (!input) throw new Error("Usage: bun scripts/inspect-model-assets.ts --input <asset-source> [--output model-report.json]");
const inputDirectory = resolve(input);
const outputPath = resolve(option("--output") ?? join(inputDirectory, "model-report.json"));
const speciesDirectories = (await readdir(inputDirectory, { withFileTypes: true })).filter((entry) => entry.isDirectory());
const models: Array<{ speciesId: string; path: string; inspection?: ReturnType<typeof inspectGlb>; errors: string[] }> = [];

for (const directory of speciesDirectories.sort((a, b) => a.name.localeCompare(b.name))) {
  const speciesDirectory = join(inputDirectory, directory.name);
  const files = (await readdir(speciesDirectory, { withFileTypes: true })).filter((entry) => entry.isFile());
  const model = files.find((entry) => [".glb", ".gltf"].includes(extname(entry.name).toLowerCase()));
  if (!model) continue;
  const path = join(speciesDirectory, model.name);
  try {
    const extension = extname(path).toLowerCase();
    const inspection = extension === ".glb"
      ? inspectGlb(new Uint8Array(await Bun.file(path).arrayBuffer()))
      : inspectGltfJson(await Bun.file(path).text(), Bun.file(path).size);
    models.push({ speciesId: directory.name, path: basename(path), inspection, errors: modelBudgetErrors(inspection) });
  } catch (error) {
    models.push({ speciesId: directory.name, path: basename(path), errors: [error instanceof Error ? error.message : String(error)] });
  }
}

const report = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  inputDirectory,
  models,
  summary: {
    inspected: models.length,
    passed: models.filter((model) => model.errors.length === 0).length,
    failed: models.filter((model) => model.errors.length > 0).length,
  },
};
await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.table(models.map((model) => ({
  species: model.speciesId,
  triangles: model.inspection?.triangleCount ?? "—",
  nodes: model.inspection?.nodeCount ?? "—",
  bones: model.inspection?.boneCount ?? "—",
  animations: model.inspection?.animationNames.length ?? "—",
  status: model.errors.length === 0 ? "PASS" : model.errors.join("; "),
})));
console.log(`Model inspection: ${report.summary.passed}/${report.summary.inspected} passed · report ${outputPath}`);
if (report.summary.failed > 0) process.exitCode = 1;
