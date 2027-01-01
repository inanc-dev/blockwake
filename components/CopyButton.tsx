"use client";

import { useEffect, useState } from "react";
import { translations, type Language } from "@/lib/i18n";

const RESULT_TIME = 1_600;
const CHECK_ICON = "M1.5 7.5L5.5 11.5L12.5 3";
const COPY_ICON = "M4.5 4.5H13V13H4.5ZM9.5 4.5V1H1V9.5H4.5";

type Props = {
  value: string;
  label: string;
  language: Language;
  children?: React.ReactNode;
};

export function CopyButton({ value, label, language, children }: Props) {
  const t = translations[language];
  const [result, setResult] = useState<"copied" | "copyFailed" | null>(null);

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), RESULT_TIME);
    return () => clearTimeout(timer);
  }, [result]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setResult("copied");
    } catch {
      setResult("copyFailed");
    }
  };

  return (
    <button
      type="button"
      className="copy"
      title={label}
      aria-label={`${label}: ${value}`}
      data-result={result}
      onClick={copy}
    >
      <span className={children ? "copy-text" : "copy-text mono"}>{children ?? value}</span>
      <span className="copy-note" role="status">
        {result && t[result]}
      </span>
      <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
        <path className="squares" d={COPY_ICON} />
        <path className="check" d={CHECK_ICON} pathLength={1} />
      </svg>
    </button>
  );
}
