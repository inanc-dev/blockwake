"use client";

import { useState } from "react";
import { DEFAULT_RULE, SMALLEST_ALERT } from "@/lib/alert-rule";
import { parseAmount, parseRange, type Range } from "@/lib/history-filter";
import { formats, translations, type Language } from "@/lib/i18n";
import { DirectionChoice } from "./FilterPanel";
import { RangeInputs } from "./RangeInputs";
import { useWatchlist, type WatchedAddress } from "./WatchlistProvider";

export function AddressRule({
  watched,
  language,
}: {
  watched: WatchedAddress;
  language: Language;
}) {
  const t = translations[language];
  const { setRule } = useWatchlist();
  const { address, rule = DEFAULT_RULE } = watched;
  const asText = (n: number | null) => (n === null ? "" : formats[language].ungrouped.format(n));
  const [draft, setDraft] = useState<Range>({ min: asText(rule.min), max: asText(rule.max) });

  const changeRange = (changes: Partial<Range>) => {
    const next = { ...draft, ...changes };
    setDraft(next);
    const used = { ...next, min: next.min || String(SMALLEST_ALERT) };
    if (parseRange(used, language).invalid) return;
    const [min, max] = [next.min, next.max].map(
      (text) => parseAmount(text, language) as number | null,
    );
    setRule(address, { ...rule, min, max });
  };

  return (
    <section className="setting">
      <h3>{t.alertHere}</h3>
      <DirectionChoice
        selected={rule.direction}
        select={(direction) => setRule(address, { ...rule, direction })}
        language={language}
      />
      <RangeInputs
        range={draft}
        placeholders={{ min: String(SMALLEST_ALERT), max: t.noLimit }}
        unit="$"
        onChange={changeRange}
        language={language}
      />
    </section>
  );
}
