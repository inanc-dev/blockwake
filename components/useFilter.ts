"use client";

import { useState } from "react";
import {
  DEFAULT_FILTER,
  translateFilter,
  withValidRange,
  type HistoryFilter,
} from "@/lib/history-filter";
import type { Language } from "@/lib/i18n";
import { useCoin } from "./CoinProvider";

// the draft is what the panel shows, the filter is the draft with its last valid range
export function useFilter(language: Language) {
  const [coin] = useCoin();
  const [state, setState] = useState({
    filter: DEFAULT_FILTER,
    draft: DEFAULT_FILTER,
    language,
    coin,
  });

  let { filter, draft } = state;
  if (state.language !== language || state.coin !== coin) {
    const carryOver = (f: HistoryFilter) => {
      const translated = translateFilter(f, state.language, language);
      // an amount means something else in another coin
      return state.coin === coin ? translated : { ...translated, min: "", max: "" };
    };
    filter = carryOver(filter);
    draft = carryOver(draft);
    setState({ filter, draft, language, coin });
  }
  const setDraft = (next: HistoryFilter) =>
    setState({ filter: withValidRange(next, filter, language), draft: next, language, coin });
  return { filter, draft, setDraft };
}
