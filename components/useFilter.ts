"use client";

import { useState } from "react";
import { DEFAULT_FILTER, translateFilter, type HistoryFilter } from "@/lib/history-filter";
import type { Language } from "@/lib/i18n";
import { useCoin } from "./CoinProvider";

export function useFilter(language: Language) {
  const [coin] = useCoin();
  const [state, setState] = useState({ filter: DEFAULT_FILTER, language, coin });

  let { filter } = state;
  if (state.language !== language || state.coin !== coin) {
    filter = translateFilter(filter, state.language, language);
    // an amount means something else in another coin
    if (state.coin !== coin) filter = { ...filter, min: "", max: "" };
    setState({ filter, language, coin });
  }
  return [filter, (next: HistoryFilter) => setState({ filter: next, language, coin })] as const;
}
