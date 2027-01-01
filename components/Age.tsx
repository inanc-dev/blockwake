"use client";

import { useEffect, useState } from "react";
import { formats, translations, type Language } from "@/lib/i18n";

type Props = { timestamp: number; language: Language; brief?: boolean };

export function Age({ timestamp, language, brief = false }: Props) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const t = translations[language];
  const seconds = Math.max(0, Math.round(now / 1000 - timestamp));
  if (seconds < 60) return <>{t.secondsAgo(seconds)}</>;
  if (seconds < 60 * 60) return <>{t.minutesAgo(Math.floor(seconds / 60))}</>;
  if (seconds < 24 * 60 * 60) return <>{t.hoursAgo(Math.floor(seconds / 3600))}</>;
  const { day, date } = formats[language];
  return <>{(brief ? day : date).format(timestamp * 1000)}</>;
}
