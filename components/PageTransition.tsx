"use client";

import { useEffect, useRef, ViewTransition } from "react";
import type { Language } from "@/lib/i18n";

const DIRECTIONAL = { forward: "forward", back: "back", default: "fade" };

type Props = { name: string; language: Language; children: React.ReactNode };

export function PageTransition({ name, language, children }: Props) {
  const previousLanguage = useRef(language);
  const languageChanged = previousLanguage.current !== language;
  useEffect(() => {
    previousLanguage.current = language;
  }, [language]);

  return (
    <ViewTransition
      name={name}
      share={name === "hero" ? "hero-morph" : DIRECTIONAL}
      update={{ back: "fade", default: languageChanged ? "fade" : "none" }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
