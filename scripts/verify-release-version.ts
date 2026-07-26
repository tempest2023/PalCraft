import { join } from "node:path";

const projectRoot = join(import.meta.dir, "..");

const packageJson = await Bun.file(join(projectRoot, "package.json")).json() as { version?: string };
const tauriConfig = await Bun.file(join(projectRoot, "src-tauri", "tauri.conf.json")).json() as { version?: string };
const cargoToml = await Bun.file(join(projectRoot, "src-tauri", "Cargo.toml")).text();
const cargoVersion = cargoToml.match(/^version\s*=\s*"([^"]+)"/m)?.[1];

const versions = {
  "package.json": packageJson.version,
  "src-tauri/tauri.conf.json": tauriConfig.version,
  "src-tauri/Cargo.toml": cargoVersion,
};

const missing = Object.entries(versions).filter(([, version]) => !version);
if (missing.length > 0) {
  throw new Error(`无法读取版本号：${missing.map(([file]) => file).join(", ")}`);
}

const uniqueVersions = new Set(Object.values(versions));
if (uniqueVersions.size !== 1) {
  throw new Error(
    `发行版本不一致：${Object.entries(versions).map(([file, version]) => `${file}=${version}`).join(", ")}`,
  );
}

const version = tauriConfig.version!;
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
  throw new Error(`发行版本必须是 SemVer：${version}`);
}

if (process.env.GITHUB_REF_TYPE === "tag") {
  const expectedTag = `v${version}`;
  const actualTag = process.env.GITHUB_REF_NAME;
  if (actualTag !== expectedTag) {
    throw new Error(`Git 标签与应用版本不一致：期望 ${expectedTag}，实际 ${actualTag ?? "<empty>"}`);
  }
}

console.log(`Release version v${version} is consistent.`);
