import { access, copyFile, mkdir, readdir } from "node:fs/promises";
import { extname, join, resolve } from "node:path";

function option(name: string) {
  const index = Bun.argv.indexOf(name);
  return index >= 0 ? Bun.argv[index + 1] : undefined;
}

const input = option("--input");
const output = resolve(option("--output") ?? "model-render-output");
const blender = option("--blender") ?? "blender";
const pskAddon = option("--psk-addon");
if (!input) throw new Error("Usage: bun scripts/render-model-portraits.ts --input <asset-source> [--output model-render-output] [--blender /path/to/blender] [--psk-addon /path/to/io_scene_psk_psa.zip]");
const inputDirectory = resolve(input);
const pythonScript = resolve("scripts/render-pal-portrait.py");
await access(pythonScript);
await mkdir(output, { recursive: true });

const speciesDirectories = (await readdir(inputDirectory, { withFileTypes: true })).filter((entry) => entry.isDirectory());
let rendered = 0;
for (const directory of speciesDirectories.sort((a, b) => a.name.localeCompare(b.name))) {
  const sourceDirectory = join(inputDirectory, directory.name);
  const files = (await readdir(sourceDirectory, { withFileTypes: true })).filter((entry) => entry.isFile());
  const model = files
    .filter((entry) => [".glb", ".gltf", ".fbx", ".psk", ".pskx"].includes(extname(entry.name).toLowerCase()))
    .sort((left, right) => {
      const preference = [".glb", ".gltf", ".fbx", ".psk", ".pskx"];
      return preference.indexOf(extname(left.name).toLowerCase()) - preference.indexOf(extname(right.name).toLowerCase());
    })[0];
  if (!model) continue;
  const targetDirectory = join(output, directory.name);
  await mkdir(targetDirectory, { recursive: true });
  await copyFile(join(sourceDirectory, model.name), join(targetDirectory, `source-model${extname(model.name).toLowerCase()}`));
  const sourceMetadata = files.find((entry) => entry.name.toLowerCase() === "source.json");
  if (sourceMetadata) await copyFile(join(sourceDirectory, sourceMetadata.name), join(targetDirectory, "source.json"));
  const command = [
    blender,
    "--background",
    "--python",
    pythonScript,
    "--",
    "--input",
    join(sourceDirectory, model.name),
    "--output",
    join(targetDirectory, "portrait.png"),
    "--model-output",
    join(targetDirectory, "model.glb"),
  ];
  if (pskAddon) command.push("--psk-addon", resolve(pskAddon));
  const process = Bun.spawn(command, { stdout: "inherit", stderr: "inherit" });
  const exitCode = await process.exited;
  if (exitCode !== 0) throw new Error(`Blender failed for ${directory.name} with exit code ${exitCode}`);
  rendered += 1;
}
console.log(`Rendered ${rendered} transparent model portraits into ${output}`);
