import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { palCatalog } from "../src/content/palCatalog";
import { SourcePalSnapshotSchema } from "../src/content/sourceSchemas";

const wikiFilesBySpeciesId: Record<string, [icon: string, fallback: string]> = {
  lamball: ["Lamball icon.png", "Lamball.png"],
  cattiva: ["Cattiva icon.png", "Cattiva.png"],
  pengullet: ["Pengullet icon.png", "Pengullet.png"],
  chillette: ["Chillet icon.png", "Chillet.png"],
  dinossom: ["Dinossom icon.png", "Dinossom.png"],
  astegon: ["Astegon icon.png", "Astegon.png"],
  jetragon: ["Jetragon icon.png", "Jetragon.png"],
  chikipi: ["Chikipi icon.png", "Chikipi.png"],
  galeclaw: ["Galeclaw icon.png", "Galeclaw.png"],
  nitewing: ["Nitewing icon.png", "Nitewing.png"],
  beakon: ["Beakon icon.png", "Beakon.png"],
  ragnahawk: ["Ragnahawk icon.png", "Ragnahawk.png"],
  frostallion: ["Frostallion icon.png", "Frostallion.png"],
  fuack: ["Fuack icon.png", "Fuack.png"],
  teafant: ["Teafant icon.png", "Teafant.png"],
  celaray: ["Celaray icon.png", "Celaray.png"],
  surfent: ["Surfent icon.png", "Surfent.png"],
  azurobe: ["Azurobe icon.png", "Azurobe.png"],
  jormuntide: ["Jormuntide icon.png", "Jormuntide.png"],
  lifmunk: ["Lifmunk icon.png", "Lifmunk.png"],
  gumoss: ["Gumoss icon.png", "Gumoss.png"],
  daedream: ["Daedream icon.png", "Daedream.png"],
  tombat: ["Tombat icon.png", "Tombat.png"],
  menasting: ["Menasting icon.png", "Menasting.png"],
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
const apiUrl = new URL("https://palworld.wiki.gg/api.php");
apiUrl.search = new URLSearchParams({
  action: "query",
  titles: fileCandidates.map((candidate) => candidate.title).join("|"),
  prop: "imageinfo",
  iiprop: "url|sha1|size|timestamp",
  format: "json",
  formatversion: "2",
}).toString();

const response = await fetch(apiUrl, { headers: { "User-Agent": "PalCraft-Asset-Importer/1.0" } });
if (!response.ok) throw new Error(`Palworld Wiki API returned ${response.status}`);
const payload = await response.json() as { query?: { pages?: WikiPage[] } };
const pages = payload.query?.pages ?? [];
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
