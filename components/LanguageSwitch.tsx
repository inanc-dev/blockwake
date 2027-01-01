"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LANGUAGE_COOKIE, LANGUAGES, translations, type Language } from "@/lib/i18n";
import { translatePath } from "@/lib/paths";

const TRANSITION_TIMEOUT = 2000;
const SCROLL_STARTS = ["wheel", "touchmove", "keydown", "pointerdown"];
const NAMES: Record<Language, string> = { tr: "Türkçe", en: "English" };

export function LanguageSwitch({ language }: { language: Language }) {
  const router = useRouter();
  const path = usePathname();
  const [picked, setPicked] = useState(language);
  useEffect(() => setPicked(language), [language]);
  const other = LANGUAGES.find((option) => option !== language)!;
  const select = (next: Language) => {
    setPicked(next);
    document.cookie = `${LANGUAGE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    const root = document.documentElement;
    root.dataset.switchingLanguage = "";
    // the page is a still picture during the transition, so scrolling has to end it
    const skip = () => (root.dataset.switchingLanguage = "skip");
    for (const event of SCROLL_STARTS) addEventListener(event, skip, { passive: true });
    setTimeout(() => {
      for (const event of SCROLL_STARTS) removeEventListener(event, skip);
      delete root.dataset.switchingLanguage;
    }, TRANSITION_TIMEOUT);
    const target = translatePath(path, next);
    if (target !== path) router.replace(target, { scroll: false });
    router.refresh();
  };

  return (
    <button
      type="button"
      className="languages"
      aria-label={`${translations[language].languageChoice}: ${NAMES[language]}`}
      title={NAMES[other]}
      style={{ "--picked": LANGUAGES.indexOf(picked) } as React.CSSProperties}
      onClick={() => select(other)}
    >
      {LANGUAGES.map((option) => (
        <span key={option} lang={option} data-picked={option === picked}>
          {option.toUpperCase()}
        </span>
      ))}
    </button>
  );
}
