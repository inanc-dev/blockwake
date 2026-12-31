"use client";

import { useEffect, useState } from "react";
import type { AssetId } from "@/lib/assets";
import type { PriceHistory, PriceRange } from "@/lib/types";

const REFRESH = 5 * 60_000;

export function usePriceHistory(asset: AssetId, range: PriceRange) {
  const [loaded, setLoaded] = useState<{ range: PriceRange; history: PriceHistory } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch(`/api/price/${range}?asset=${asset}`, { signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        setLoaded({ range, history: await response.json() });
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    };
    setFailed(false);
    void load();
    const timer = setInterval(load, REFRESH);
    document.addEventListener("visibilitychange", load);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [asset, range, attempt]);

  return { loaded, failed, retry: () => setAttempt(attempt + 1) };
}
