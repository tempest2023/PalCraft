import seoLocalization from "./seoLocalization.json";

export const supportedLanguages = ["zh-CN", "ja-JP", "en-US"] as const;
export type Language = (typeof supportedLanguages)[number];

export interface LocalizedSeoContent {
  path: string;
  ogLocale: string;
  title: string;
  socialTitle: string;
  description: string;
  socialDescription: string;
  imageAlt: string;
  heading: string;
  intro: string;
  loading: string;
  javascriptRequired: string;
  keywords: readonly string[];
  genres: readonly string[];
}

export const seoContentByLanguage: Readonly<Record<Language, LocalizedSeoContent>> = seoLocalization;

export function languageFromSystemLocale(locale: string | null | undefined): Language {
  const languageCode = locale?.trim().toLowerCase().split(/[-_]/, 1)[0];
  if (languageCode === "zh") return "zh-CN";
  if (languageCode === "ja") return "ja-JP";
  return "en-US";
}

export function languageFromSeoPath(pathname: string): Language | null {
  const firstSegment = pathname.split("/").filter(Boolean)[0]?.toLowerCase();
  if (firstSegment === "ja") return "ja-JP";
  if (firstSegment === "en") return "en-US";
  if (!firstSegment) return "zh-CN";
  return null;
}

export function seoPathForLanguage(language: Language) {
  return seoContentByLanguage[language].path;
}
