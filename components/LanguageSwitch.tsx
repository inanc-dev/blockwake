"use client";

import { usePathname, useRouter } from "next/navigation";
import { LANGUAGE_COOKIE, LANGUAGES, translations, type Language } from "@/lib/i18n";
import { translatePath } from "@/lib/paths";

const TRANSITION_TIMEOUT = 2000;
const NAMES: Record<Language, string> = { tr: "Türkçe", en: "English" };

export function LanguageSwitch({ language }: { language: Language }) {
  const router = useRouter();
  const path = usePathname();
  const select = (next: Language) => {
    if (next === language) return;
    document.cookie = `${LANGUAGE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    const root = document.documentElement;
    root.dataset.switchingLanguage = "";
    setTimeout(() => delete root.dataset.switchingLanguage, TRANSITION_TIMEOUT);
    const target = translatePath(path, next);
    if (target !== path) router.replace(target, { scroll: false });
    router.refresh();
  };

  return (
    <div className="languages" role="group" aria-label={translations[language].languageChoice}>
      {LANGUAGES.map((option) => (
        <button
          key={option}
          type="button"
          lang={option}
          aria-label={NAMES[option]}
          title={NAMES[option]}
          aria-pressed={option === language}
          onClick={() => select(option)}
        >
          {option.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
