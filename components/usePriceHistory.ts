"use client";

import { useEffect, useState } from "react";
import type { ChartCoin, PriceHistory, PriceRange } from "@/lib/types";

const REFRESH = 5 * 60_000;

type Loaded = { coin: ChartCoin; range: PriceRange; history: PriceHistory };

// shown at once when a chart is opened again, until the fresh one arrives
const latest = new Map<string, Loaded>();

export function usePriceHistory(coin: ChartCoin, range: PriceRange) {
  const key = `${coin}-${range}`;
  const [loaded, setLoaded] = useState(() => latest.get(key) ?? null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch(`/api/price/${range}?coin=${coin}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const next = { coin, range, history: await response.json() };
        latest.set(key, next);
        setLoaded(next);
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    };
    setFailed(false);
    setLoaded((previous) => latest.get(key) ?? previous);
    void load();
    const timer = setInterval(load, REFRESH);
    document.addEventListener("visibilitychange", load);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [coin, range, key, attempt]);

  return { loaded, failed, retry: () => setAttempt(attempt + 1) };
}
