"use client";

import { useEffect, useState } from "react";
import { translations, type Language } from "@/lib/i18n";

export function Age({ timestamp, language }: { timestamp: number; language: Language }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const t = translations[language];
  const seconds = Math.max(0, Math.round(now / 1000 - timestamp));
  return <>{seconds < 60 ? t.secondsAgo(seconds) : t.minutesAgo(Math.floor(seconds / 60))}</>;
}
