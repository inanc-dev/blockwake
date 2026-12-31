"use client";

import { NoticePage } from "@/components/NoticePage";
import { translations } from "@/lib/i18n";

export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  const language = document.documentElement.lang === "tr" ? "tr" : "en";
  const t = translations[language];
  return (
    <NoticePage title={t.pageError} note={t.pageErrorNote} language={language} tryAgain={retry} />
  );
}
