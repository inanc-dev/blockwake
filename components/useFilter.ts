"use client";

import { useState } from "react";
import { DEFAULT_FILTER, translateFilter, type HistoryFilter } from "@/lib/history-filter";
import type { Language } from "@/lib/i18n";

export function useFilter(language: Language) {
  const [state, setState] = useState({ filter: DEFAULT_FILTER, language });

  let { filter } = state;
  if (state.language !== language) {
    filter = translateFilter(filter, state.language, language);
    setState({ filter, language });
  }
  return [filter, (next: HistoryFilter) => setState({ filter: next, language })] as const;
}
