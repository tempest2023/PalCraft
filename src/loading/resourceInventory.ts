import { achievements } from "../achievements/catalog";
import { versionedAssetUrl } from "../content/assetUrl";
import type { RuntimeContent } from "../content/runtimeContent";

const UI_ASSETS = [
  "achievement",
  "back",
  "coin",
  "feature-station",
  "instructions",
  "launcher",
  "map-locked",
  "map",
  "merge-path",
  "next-pal",
  "order-complete",
  "paldex",
  "route-complete",
  "settings",
  "skill-magnet",
  "skill-shockwave",
  "skill-upgrade",
  "start-merge",
] as const;

interface AtlasAsset {
  url: string;
  contentHash: string;
}

function unique<T>(values: Iterable<T>) {
  return [...new Set(values)];
}

export function collectGameImageAssets(
  content: RuntimeContent,
  atlasVariant: AtlasAsset | null = null,
) {
  const palIds = unique(content.routes.flatMap((route) => route.tiers.map((tier) => tier.palId)));
  const sphereAssets = unique(content.scenes.map((scene) => scene.campaign.sphereAsset));

  return unique([
    "/assets/pals/cattiva/portrait.png",
    "/assets/branding/game-icon.png",
    "/assets/ui/unknown-pal.svg",
    ...UI_ASSETS.map((name) => `/assets/ui/generated/${name}.png`),
    ...sphereAssets.map((name) => `/assets/spheres/${name}.webp`),
    ...palIds.map((id) => versionedAssetUrl(`/assets/pals/${id}/portrait.png`, content.contentHash)),
    "/assets/achievements/summary.png",
    ...achievements.map((definition) => `/assets/achievements/${definition.id}.png`),
    ...(atlasVariant ? [versionedAssetUrl(atlasVariant.url, atlasVariant.contentHash)] : []),
  ]);
}
