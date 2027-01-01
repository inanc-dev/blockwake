"use client";

import { useEffect, useState } from "react";
import type { Balances } from "@/lib/coins";
import { fetchJson } from "@/lib/fetch-json";
import type { BalanceResponse } from "@/lib/types";

const REFRESH = 60_000;

export function useBalances(addresses: string[]) {
  const [balances, setBalances] = useState<Record<string, Balances | undefined>>({});
  const list = addresses.join();

  useEffect(() => {
    if (!list) return;
    const controller = new AbortController();
    const load = async () => {
      if (document.hidden) return;
      // one after the other, to stay far below the limit of the RPC
      for (const address of list.split(",")) {
        try {
          const path = `/api/address/${address}/balance`;
          const { balances } = await fetchJson<BalanceResponse>(path, controller.signal);
          if (balances) setBalances((known) => ({ ...known, [address]: balances }));
        } catch {
          if (controller.signal.aborted) return;
        }
      }
    };
    void load();
    const timer = setInterval(load, REFRESH);
    document.addEventListener("visibilitychange", load);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [list]);

  return balances;
}
