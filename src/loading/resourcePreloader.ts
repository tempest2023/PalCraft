import { loadTextureAtlasManifest } from "../content/assetCatalog";
import type { RuntimeContent } from "../content/runtimeContent";
import { selectTextureAtlasVariant } from "../content/textureAtlas";
import { preloadFeedbackAudio } from "../platform/feedback";
import { collectGameImageAssets } from "./resourceInventory";
import { preloadSceneDecorationModels } from "../game/sceneDecorationAssets";

export type ResourceLoadingStage = "images" | "audio" | "finishing";

export interface ResourceLoadingUpdate {
  progress: number;
  stage: ResourceLoadingStage;
}

const decodedImages = new Map<string, HTMLImageElement>();

export async function buildGameImageAssets(content: RuntimeContent) {
  const atlasManifest = await loadTextureAtlasManifest();
  if (!atlasManifest) throw new Error("Texture atlas manifest failed");
  const atlasVariant = selectTextureAtlasVariant(atlasManifest, Math.min(window.devicePixelRatio || 1, 2));
  return collectGameImageAssets(content, atlasVariant);
}

function loadAndDecodeImage(url: string) {
  if (decodedImages.has(url)) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      const decoded = typeof image.decode === "function" ? image.decode() : Promise.resolve();
      void decoded.then(() => {
        decodedImages.set(url, image);
        resolve();
      }, reject);
    };
    image.onerror = () => reject(new Error(`Resource request failed: ${url}`));
    image.src = url;
  });
}

async function loadWithRetry(url: string) {
  try {
    await loadAndDecodeImage(url);
  } catch {
    await new Promise((resolve) => window.setTimeout(resolve, 240));
    await loadAndDecodeImage(url);
  }
}

function preferredConcurrency() {
  const connection = (navigator as Navigator & {
    connection?: { effectiveType?: string; saveData?: boolean };
  }).connection;
  if (connection?.saveData || connection?.effectiveType === "slow-2g" || connection?.effectiveType === "2g") return 2;
  return 6;
}

async function loadImages(
  urls: readonly string[],
  onProgress: (completed: number, total: number) => void,
) {
  let nextIndex = 0;
  let completed = 0;
  const worker = async () => {
    while (nextIndex < urls.length) {
      const url = urls[nextIndex];
      nextIndex += 1;
      await loadWithRetry(url);
      completed += 1;
      onProgress(completed, urls.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(preferredConcurrency(), urls.length) }, worker));
}

export async function preloadGameResources(
  content: RuntimeContent,
  onUpdate: (update: ResourceLoadingUpdate) => void,
) {
  const imageAssets = await buildGameImageAssets(content);
  onUpdate({ progress: 0, stage: "images" });
  await loadImages(imageAssets, (completed, total) => {
    onUpdate({ progress: total > 0 ? (completed / total) * 0.84 : 0.84, stage: "images" });
  });

  onUpdate({ progress: 0.86, stage: "audio" });
  const audio = await preloadFeedbackAudio();
  if (audio.some((buffer) => buffer === null)) throw new Error("Audio preload failed");
  onUpdate({ progress: 0.92, stage: "finishing" });
  await preloadSceneDecorationModels();
  onUpdate({ progress: 0.96, stage: "finishing" });

  if (document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready,
      new Promise((resolve) => window.setTimeout(resolve, 1800)),
    ]);
  }
  onUpdate({ progress: 1, stage: "finishing" });
}
