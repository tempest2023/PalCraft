import { copyFile, mkdir, readdir, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join, relative, resolve } from "node:path";

const palModelNames = [
  ["lamball", "SheepBall"],
  ["cattiva", "PinkCat"],
  ["pengullet", "Penguin"],
  ["chillette", "WeaselDragon"],
  ["dinossom", "FlowerDinosaur"],
  ["astegon", "BlackMetalDragon"],
  ["jetragon", "JetDragon"],
  ["chikipi", "ChickenPal"],
  ["galeclaw", "Eagle"],
  ["nitewing", "HawkBird"],
  ["beakon", "ThunderBird"],
  ["ragnahawk", "RedArmorBird"],
  ["frostallion", "IceHorse"],
  ["fuack", "BluePlatypus"],
  ["teafant", "Ganesha"],
  ["celaray", "FlyingManta"],
  ["surfent", "Serpent"],
  ["azurobe", "BlueDragon"],
  ["jormuntide", "Umihebi"],
  ["lifmunk", "Hedgehog"],
  ["vixy", "CuteFox"],
  ["gumoss", "PlantSlime"],
  ["daedream", "DreamDemon"],
  ["tombat", "CatBat"],
  ["menasting", "DarkScorpion"],
] as const;

function option(name: string) {
  const index = Bun.argv.indexOf(name);
  return index >= 0 ? Bun.argv[index + 1] : undefined;
}

async function collectFiles(directory: string): Promise<string[]> {
  const result: string[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await collectFiles(path));
    else if (entry.isFile()) result.push(path);
  }
  return result;
}

function isWithin(parent: string, candidate: string) {
  const path = relative(parent, candidate);
  return path !== "" && !path.startsWith("..") && !path.startsWith("/");
}

const inputOption = option("--input");
const outputDirectory = resolve(option("--output") ?? "official-model-source");
const upstreamVersion = option("--revision") ?? new Date().toISOString().slice(0, 10);
const allowPartial = Bun.argv.includes("--allow-partial");
if (!inputOption) {
  throw new Error("Usage: bun scripts/stage-fmodel-assets.ts --input <FModel Output/Exports> [--output official-model-source] [--revision version] [--allow-partial]");
}

const inputDirectory = resolve(inputOption);
const files = await collectFiles(inputDirectory);
const missing: string[] = [];
let staged = 0;

for (const [speciesId, internalName] of palModelNames) {
  const expectedNames = new Set([`sk_${internalName}.psk`, `sk_${internalName}.pskx`].map((name) => name.toLowerCase()));
  const modelPath = files.find((path) => expectedNames.has(basename(path).toLowerCase()));
  if (!modelPath) {
    missing.push(`${speciesId} (SK_${internalName})`);
    continue;
  }

  const targetDirectory = join(outputDirectory, speciesId);
  const textureDirectory = join(targetDirectory, "textures");
  await mkdir(textureDirectory, { recursive: true });
  await copyFile(modelPath, join(targetDirectory, `model${extname(modelPath).toLowerCase()}`));

  const modelDirectory = dirname(modelPath);
  const textures = files.filter((path) => {
    const extension = extname(path).toLowerCase();
    return isWithin(modelDirectory, path) && [".png", ".tga", ".jpg", ".jpeg"].includes(extension);
  });
  for (const texturePath of textures) {
    const textureRelativePath = relative(modelDirectory, texturePath);
    const targetPath = join(textureDirectory, textureRelativePath);
    await mkdir(dirname(targetPath), { recursive: true });
    await copyFile(texturePath, targetPath);
  }

  await writeFile(join(targetDirectory, "source.json"), `${JSON.stringify({
    sourceType: "official-game-open",
    speciesId,
    internalName,
    upstreamPath: relative(inputDirectory, modelPath),
    upstreamVersion,
    importedAt: new Date().toISOString(),
    textureCount: textures.length,
  }, null, 2)}\n`, "utf8");
  console.log(`Staged ${speciesId} from SK_${internalName} with ${textures.length} textures`);
  staged += 1;
}

if (missing.length > 0) {
  console.warn(`Missing ${missing.length} expected Pal models:\n- ${missing.join("\n- ")}`);
  if (!allowPartial) process.exitCode = 1;
}
console.log(`Staged ${staged}/${palModelNames.length} FModel Pal packages into ${relative(process.cwd(), outputDirectory)}`);
