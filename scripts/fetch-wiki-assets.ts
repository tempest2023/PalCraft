import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { palCatalog } from "../src/content/palCatalog";
import { SourcePalSnapshotSchema } from "../src/content/sourceSchemas";

const wikiFilesBySpeciesId: Record<string, [icon: string, fallback: string]> = {
  lamball: ["Lamball.png", "Lamball icon.png"],
  cattiva: ["Cattiva.png", "Cattiva icon.png"],
  pengullet: ["Pengullet.png", "Pengullet icon.png"],
  chillette: ["Chillet.png", "Chillet icon.png"],
  dinossom: ["Dinossom.png", "Dinossom icon.png"],
  astegon: ["Astegon.png", "Astegon icon.png"],
  jetragon: ["Jetragon.png", "Jetragon icon.png"],
  chikipi: ["Chikipi.png", "Chikipi icon.png"],
  galeclaw: ["Galeclaw.png", "Galeclaw icon.png"],
  nitewing: ["Nitewing.png", "Nitewing icon.png"],
  beakon: ["Beakon.png", "Beakon icon.png"],
  relaxaurus: ["Relaxaurus.png", "Relaxaurus icon.png"],
  ragnahawk: ["Ragnahawk.png", "Ragnahawk icon.png"],
  frostallion: ["Frostallion.png", "Frostallion icon.png"],
  fuack: ["Fuack.png", "Fuack icon.png"],
  teafant: ["Teafant.png", "Teafant icon.png"],
  celaray: ["Celaray.png", "Celaray icon.png"],
  surfent: ["Surfent.png", "Surfent icon.png"],
  azurobe: ["Azurobe.png", "Azurobe icon.png"],
  jormuntide: ["Jormuntide.png", "Jormuntide icon.png"],
  lifmunk: ["Lifmunk.png", "Lifmunk icon.png"],
  vixy: ["Vixy.png", "Vixy icon.png"],
  gumoss: ["Gumoss.png", "Gumoss icon.png"],
  daedream: ["Daedream.png", "Daedream icon.png"],
  tombat: ["Tombat.png", "Tombat icon.png"],
  menasting: ["Menasting.png", "Menasting icon.png"],
  mammorest: ["Mammorest.png", "Mammorest icon.png"],
  moonqueen: ["Selyne.png", "Selyne icon.png"],
  // Do not fall back to the head-only icon: the game requires a complete-body portrait.
  astralym: ["Astralym.png", "Astralym render.png"],
};

interface WikiImageInfo {
  timestamp: string;
  url: string;
  descriptionurl: string;
  sha1: string;
}

interface WikiPage {
  title: string;
  missing?: boolean;
  imageinfo?: WikiImageInfo[];
}

const outputArgumentIndex = Bun.argv.indexOf("--output");
const output = outputArgumentIndex >= 0 ? Bun.argv[outputArgumentIndex + 1] : "public/assets/pals";
const missingMappings = palCatalog.filter((pal) => !wikiFilesBySpeciesId[pal.id]);
if (missingMappings.length > 0) throw new Error(`Missing wiki file mappings: ${missingMappings.map((pal) => pal.id).join(", ")}`);

const fileCandidates = Object.entries(wikiFilesBySpeciesId).flatMap(([speciesId, filenames]) =>
  filenames.map((filename, priority) => ({ speciesId, title: `File:${filename}`, priority })),
);
const candidateByTitle = new Map(fileCandidates.map((candidate) => [candidate.title, candidate]));
const pages: WikiPage[] = [];
for (let start = 0; start < fileCandidates.length; start += 40) {
  const apiUrl = new URL("https://palworld.wiki.gg/api.php");
  apiUrl.search = new URLSearchParams({
    action: "query",
    titles: fileCandidates.slice(start, start + 40).map((candidate) => candidate.title).join("|"),
    prop: "imageinfo",
    iiprop: "url|sha1|size|timestamp",
    format: "json",
    formatversion: "2",
  }).toString();
  const response = await fetch(apiUrl, { headers: { "User-Agent": "PalCraft-Asset-Importer/1.0" } });
  if (!response.ok) throw new Error(`Palworld Wiki API returned ${response.status}`);
  const payload = await response.json() as { query?: { pages?: WikiPage[] } };
  pages.push(...(payload.query?.pages ?? []));
}
const selectedPages = new Map<string, { page: WikiPage; priority: number }>();
for (const page of pages) {
  const candidate = candidateByTitle.get(page.title);
  if (!candidate || page.missing || !page.imageinfo?.[0]) continue;
  const selected = selectedPages.get(candidate.speciesId);
  if (!selected || candidate.priority < selected.priority) {
    selectedPages.set(candidate.speciesId, { page, priority: candidate.priority });
  }
}
const capturedAt = new Date().toISOString();
const sourceSnapshot = SourcePalSnapshotSchema.parse({
  schemaVersion: 1,
  provider: "pal-wiki",
  capturedAt,
  records: [...selectedPages.entries()].map(([speciesId, { page }]) => {
    const image = page.imageinfo![0];
    return {
      provider: "pal-wiki",
      sourceId: page.title,
      mappedSpeciesId: speciesId,
      snapshotVersion: image.sha1,
      displayName: palCatalog.find((pal) => pal.id === speciesId)?.displayName,
      sourceUrl: image.descriptionurl,
      assetUrl: image.url,
      raw: { timestamp: image.timestamp, title: page.title },
    };
  }),
});
const temporaryDirectory = await mkdtemp(join(tmpdir(), "palcraft-wiki-assets-"));

try {
  for (const [speciesId, selection] of selectedPages) {
    const page = selection.page;
    const image = page.imageinfo?.[0];
    if (!image) continue;
    const speciesDirectory = join(temporaryDirectory, speciesId);
    await mkdir(speciesDirectory, { recursive: true });
    const imageResponse = await fetch(image.url, { headers: { "User-Agent": "PalCraft-Asset-Importer/1.0" } });
    if (!imageResponse.ok) throw new Error(`Failed to download ${page.title}: ${imageResponse.status}`);
    await writeFile(join(speciesDirectory, "portrait.png"), new Uint8Array(await imageResponse.arrayBuffer()));
    await writeFile(join(speciesDirectory, "source.json"), JSON.stringify({
      provider: "pal-wiki",
      sourceId: page.title,
      mappedSpeciesId: speciesId,
      upstreamPath: image.descriptionurl,
      upstreamVersion: image.sha1,
      upstreamTimestamp: image.timestamp,
    }, null, 2));
  }

  await writeFile(join(temporaryDirectory, "source-snapshot.json"), `${JSON.stringify(sourceSnapshot, null, 2)}\n`);

  const downloaded = await Array.fromAsync(new Bun.Glob("*/portrait.png").scan({ cwd: temporaryDirectory }));
  if (downloaded.length !== palCatalog.length) {
    const downloadedSpecies = new Set(downloaded.map((path) => path.split("/")[0]));
    const missing = palCatalog.filter((pal) => !downloadedSpecies.has(pal.id)).map((pal) => pal.id);
    throw new Error(`Downloaded ${downloaded.length}/${palCatalog.length} textures; missing: ${missing.join(", ")}`);
  }

  const child = Bun.spawn([
    "bun",
    "scripts/import-assets.ts",
    "--input",
    temporaryDirectory,
    "--output",
    output,
    "--source",
    "pal-wiki",
    "--revision",
    "wiki-current",
  ], { cwd: process.cwd(), stdout: "inherit", stderr: "inherit" });
  const exitCode = await child.exited;
  if (exitCode !== 0) throw new Error(`Asset importer exited with code ${exitCode}`);
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true });
}
