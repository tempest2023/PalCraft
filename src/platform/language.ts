import { languageFromSystemLocale, type Language } from "../seoLocalization";

export function systemLanguage(): Language {
  if (typeof navigator === "undefined") return "en-US";
  return languageFromSystemLocale(navigator.language);
}
