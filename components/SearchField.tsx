"use client";

import { useEffect, useRef } from "react";
import { translations, type Language } from "@/lib/i18n";
import type { LookupStatus } from "./useBlockLookup";

type Props = {
  value: string;
  lookup: LookupStatus | null;
  language: Language;
  change: (value: string) => void;
  openBlock: () => void;
};

export function SearchField({ value, lookup, language, change, openBlock }: Props) {
  const t = translations[language];
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).matches("input, textarea");
      if (e.key !== "/" || typing || document.querySelector("dialog[open]")) return;
      e.preventDefault();
      input.current?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="field" role="search">
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
        <path d="M13 13L18 18M14.5 8.5A6 6 0 1 1 2.5 8.5A6 6 0 0 1 14.5 8.5Z" />
      </svg>
      <input
        ref={input}
        id="search"
        type="text"
        value={value}
        aria-label={t.addressOrHash}
        placeholder={t.searchPlaceholder}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") openBlock();
          if (e.key === "Escape") change("");
        }}
      />
      {!value && <kbd aria-hidden="true">/</kbd>}
      {lookup && (
        <button
          type="button"
          className="block-lookup"
          disabled={lookup !== "idle" && lookup !== "error"}
          aria-live="polite"
          onClick={openBlock}
        >
          {t.blockLookup[lookup]}
        </button>
      )}
      {value && (
        <button
          type="button"
          className="clear"
          title={t.clearSearch}
          aria-label={t.clearSearch}
          onClick={() => {
            change("");
            input.current?.focus();
          }}
        >
          <svg viewBox="0 0 14 14" width="13" height="13" aria-hidden="true">
            <path d="M2 2L12 12M12 2L2 12" />
          </svg>
        </button>
      )}
    </div>
  );
}
