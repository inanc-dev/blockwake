import type { Language } from "./i18n";

const SECTION: Record<Language, string> = { tr: "adresler", en: "addresses" };

export const isSection = (value: string) => Object.values(SECTION).includes(value);

export const addressPath = (language: Language, address?: string) =>
  `/${SECTION[language]}${address ? `/${address}` : ""}`;

export function translatePath(path: string, language: Language) {
  const [, section, address] = path.split("/");
  return isSection(section) ? addressPath(language, address) : path;
}
