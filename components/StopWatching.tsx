"use client";

import { useEffect, useState } from "react";
import { translations, type Language } from "@/lib/i18n";

const CONFIRM_TIME = 4_000;

type Props = { name: string; language: Language; onStop: () => void };

export function StopWatching({ name, language, onStop }: Props) {
  const t = translations[language];
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!asking) return;
    const timer = setTimeout(() => setAsking(false), CONFIRM_TIME);
    return () => clearTimeout(timer);
  }, [asking]);

  return (
    <button
      type="button"
      className="stop-watching"
      data-asking={asking}
      title={asking ? undefined : t.stopWatching}
      aria-label={`${asking ? t.confirmStop : t.stopWatching} ${name}`}
      onClick={() => (asking ? onStop() : setAsking(true))}
      onBlur={() => setAsking(false)}
      onKeyDown={(e) => e.key === "Escape" && setAsking(false)}
    >
      <span>
        <span>{t.confirmStop}</span>
      </span>
      <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
        <path d="M2 2L12 12M12 2L2 12" />
      </svg>
    </button>
  );
}
