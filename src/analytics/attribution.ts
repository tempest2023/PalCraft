export const acquisitionChannels = [
  "bilibili",
  "xiaohongshu",
  "douyin",
  "github",
  "search",
  "community",
  "direct_unknown",
] as const;

export type AcquisitionChannel = (typeof acquisitionChannels)[number];

const channelBySource: Readonly<Record<string, AcquisitionChannel>> = {
  bilibili: "bilibili",
  "bilibili.com": "bilibili",
  "b23.tv": "bilibili",
  xiaohongshu: "xiaohongshu",
  xhs: "xiaohongshu",
  "xhslink.com": "xiaohongshu",
  douyin: "douyin",
  "douyin.com": "douyin",
  "v.douyin.com": "douyin",
  github: "github",
  "github.com": "github",
  google: "search",
  "google.com": "search",
  bing: "search",
  "bing.com": "search",
  baidu: "search",
  "baidu.com": "search",
  reddit: "community",
  "reddit.com": "community",
  discord: "community",
  wechat: "community",
  weixin: "community",
  qq: "community",
};

function normalizeSource(value: string | null | undefined) {
  return value?.trim().toLowerCase().replace(/^www\./, "") ?? "";
}

function sourceChannel(value: string | null | undefined) {
  const normalized = normalizeSource(value);
  if (!normalized) return null;
  const exact = channelBySource[normalized];
  if (exact) return exact;
  const campaignBase = normalized.split(/[_:/-]/, 1)[0];
  if (campaignBase && channelBySource[campaignBase]) return channelBySource[campaignBase];
  const knownDomain = Object.entries(channelBySource)
    .find(([source]) => normalized === source || normalized.endsWith(`.${source}`));
  return knownDomain?.[1] ?? null;
}

export function resolveAcquisitionChannel(
  url: string,
  referrer = "",
  distributionChannel = "",
): AcquisitionChannel {
  const currentUrl = new URL(url, "https://palcraft.invalid");
  const explicitSource = currentUrl.searchParams.get("utm_source")
    ?? currentUrl.searchParams.get("src")
    ?? distributionChannel;
  const explicitChannel = sourceChannel(explicitSource);
  if (explicitChannel) return explicitChannel;

  if (referrer) {
    try {
      const referrerChannel = sourceChannel(new URL(referrer).hostname);
      if (referrerChannel) return referrerChannel;
    } catch {
      // Invalid or privacy-trimmed referrers remain unattributed.
    }
  }

  return "direct_unknown";
}
