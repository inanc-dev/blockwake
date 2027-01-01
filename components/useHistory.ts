"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addKeys, transfersOf, type Balances, type Coin } from "@/lib/coins";
import type { BalanceResponse, Block, HistoryEntry, HistoryResponse } from "@/lib/types";
import { useFeed } from "./FeedProvider";

const FALLBACK_POLL = 5 * 60_000;
const MIN_SPIN = 600;
const WIDE = "&size=1000";

type List = { coin: Coin; oldestFirst: boolean; entries: HistoryEntry[] };

async function fetchJson<T>(path: string, signal?: AbortSignal) {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as T;
}

function merge(before: HistoryEntry[], after: HistoryEntry[]) {
  const seen = new Set(before.map((tx) => tx.key));
  return [...before, ...after.filter((tx) => !seen.has(tx.key))];
}

const overlaps = (a: HistoryEntry[], b: HistoryEntry[]) => {
  const seen = new Set(a.map((tx) => tx.key));
  return b.some((tx) => seen.has(tx.key));
};

function liveEntries(blocks: Block[], address: string, coin: Coin, oldest: number): HistoryEntry[] {
  return blocks
    .filter((b) => b.timestamp >= oldest)
    .flatMap((b) => {
      const entries = transfersOf(b, coin)
        .filter((tx) => tx.from === address || tx.to === address)
        .reverse()
        .map((tx) => {
          const outgoing = tx.from === address;
          return {
            hash: tx.hash,
            direction: (outgoing && tx.to === address
              ? "self"
              : outgoing
                ? "outgoing"
                : "incoming") as HistoryEntry["direction"],
            counterparty: outgoing ? tx.to : tx.from,
            createsContract: tx.to === null,
            amount: tx.amount,
            method: null,
            failed: false,
            timestamp: b.timestamp,
          };
        });
      return addKeys(entries, coin);
    });
}

export function useHistory(
  address: string,
  coin: Coin,
  oldestFirst: boolean,
  needsFullScan: boolean,
) {
  const { blocks } = useFeed();
  const [list, setList] = useState<List>({ coin, oldestFirst, entries: [] });
  const [next, setNext] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [balances, setBalances] = useState<Balances | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [refreshState, setRefreshState] = useState<"idle" | "running" | "failed">("idle");

  const request = useRef<AbortController | null>(null);
  const expanded = useRef(false);
  const latestList = useRef(list);
  useEffect(() => {
    latestList.current = list;
  }, [list]);

  const firstPage = `coin=${coin}&page=1${oldestFirst ? "&order=oldest" : ""}`;
  const changing = oldestFirst !== list.oldestFirst || coin !== list.coin;

  const applyBalances = useCallback((next: Balances | null) => {
    if (next === null) return false;
    setBalances(next);
    setUpdatedAt(Date.now());
    return true;
  }, []);

  const load = useCallback(
    async (page: string | null) => {
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      setStatus("loading");
      try {
        const data = await fetchJson<HistoryResponse>(
          `/api/address/${address}?${page ?? firstPage}`,
          controller.signal,
        );
        if (!page) applyBalances(data.balances);
        setList((previous) => ({
          coin,
          oldestFirst,
          entries: merge(page && previous.coin === coin ? previous.entries : [], data.transactions),
        }));
        setNext(data.next);
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    },
    [address, coin, oldestFirst, firstPage, applyBalances],
  );

  const loadNewer = useCallback(async () => {
    if (oldestFirst) return true;
    try {
      let data = await fetchJson<HistoryResponse>(`/api/address/${address}?${firstPage}`);
      const previous = latestList.current.coin === coin ? latestList.current.entries : [];
      if (previous.length && data.next && !overlaps(previous, data.transactions)) {
        // more than one page has arrived since
        data = await fetchJson<HistoryResponse>(`/api/address/${address}?${firstPage}${WIDE}`);
        if (!overlaps(previous, data.transactions)) {
          const { transactions } = data;
          setList((current) =>
            current.coin === coin ? { ...current, entries: transactions } : current,
          );
          setNext(data.next);
          return true;
        }
      }
      setList((current) => {
        if (current.coin !== coin) return current;
        const entries = merge(data.transactions, current.entries);
        return entries.length === current.entries.length ? current : { ...current, entries };
      });
      return true;
    } catch {
      return false;
    }
  }, [address, coin, oldestFirst, firstPage]);

  const loadBalance = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const ok = applyBalances(
          (await fetchJson<BalanceResponse>(`/api/address/${address}/balance`, signal)).balances,
        );
        if (ok) setRefreshState((state) => (state === "failed" ? "idle" : state));
        return ok;
      } catch {
        return false;
      }
    },
    [address, applyBalances],
  );

  useEffect(() => {
    expanded.current = false;
    void load(null);
    return () => request.current?.abort();
  }, [load]);

  useEffect(() => {
    if (!needsFullScan || changing || expanded.current || status !== "ready" || !next) return;
    expanded.current = true;
    void load(firstPage + WIDE);
  }, [needsFullScan, changing, status, next, firstPage, load]);

  const latestBlock = blocks[0]?.number;
  useEffect(() => {
    if (!latestBlock || document.hidden) return;
    const controller = new AbortController();
    void loadBalance(controller.signal);
    return () => controller.abort();
  }, [latestBlock, loadBalance]);

  useEffect(() => {
    const poll = () => {
      if (document.hidden) return;
      void loadNewer();
      void loadBalance();
    };
    const timer = setInterval(poll, FALLBACK_POLL);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [loadNewer, loadBalance]);

  const transactions = useMemo(() => {
    const { entries } = list;
    if (list.oldestFirst) return entries;
    const live = liveEntries(blocks, address, list.coin, entries.at(-1)?.timestamp ?? 0);
    const all = merge(entries, live);
    if (all.length === entries.length) return entries;
    const added = all.slice(entries.length);
    return [...added, ...entries].sort(
      (a, b) => (b.timestamp ?? Infinity) - (a.timestamp ?? Infinity),
    );
  }, [blocks, list, address]);

  const refresh = async () => {
    setRefreshState("running");
    const [balanceOk, listOk] = await Promise.all([
      loadBalance(),
      list.entries.length || status === "ready" ? loadNewer() : load(null).then(() => true),
      new Promise((r) => setTimeout(r, MIN_SPIN)),
    ]);
    setRefreshState(balanceOk && listOk ? "idle" : "failed");
  };

  return {
    transactions,
    listedCoin: list.coin,
    balances,
    status,
    changing,
    updatedAt,
    refreshState,
    refresh,
    hasMore: next !== null,
    loadMore: () => void load(list.entries.length && !changing ? next : null),
  };
}
