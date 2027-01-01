"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { fetchJson } from "@/lib/fetch-json";
import type { Gap } from "@/lib/gaps";
import type { MissedResponse, MissedTransfer } from "@/lib/types";

const FIRST_RETRY = 20_000;
const LAST_RETRY = 10 * 60_000;

// asks for one address at a time, and keeps trying until the source answers
export function useMissed(
  gaps: Gap[],
  onLoaded: (gap: Gap, address: string, transfers: MissedTransfer[]) => void,
) {
  const [failures, setFailures] = useState(0);
  const loaded = useEffectEvent(onLoaded);
  const gap = gaps[0];
  const path =
    gap && `/api/address/${gap.addresses[0]}/missed?after=${gap.after}&before=${gap.before}`;

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        const { transfers } = await fetchJson<MissedResponse>(path, controller.signal);
        setFailures(0);
        loaded(gap, gap.addresses[0], transfers);
      } catch {
        if (!controller.signal.aborted) setFailures(failures + 1);
      }
    };
    const delay = failures ? Math.min(LAST_RETRY, FIRST_RETRY * 2 ** (failures - 1)) : 0;
    const timer = setTimeout(load, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [path, failures]);
}
