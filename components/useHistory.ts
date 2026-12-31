"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BalanceResponse, Block, HistoryEntry, HistoryResponse } from "@/lib/types";
import { useFeed } from "./FeedProvider";

const FALLBACK_POLL = 5 * 60_000;
const MIN_SPIN = 600;
const FIRST_PAGE = "page=1";
const WIDE_PAGE = "page=1&size=1000";

async function fetchJson<T>(path: string, signal?: AbortSignal) {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as T;
}

function merge(before: HistoryEntry[], after: HistoryEntry[]) {
  const seen = new Set(before.map((tx) => tx.hash));
  return [...before, ...after.filter((tx) => !seen.has(tx.hash))];
}

const overlaps = (a: HistoryEntry[], b: HistoryEntry[]) => {
  const seen = new Set(a.map((tx) => tx.hash));
  return b.some((tx) => seen.has(tx.hash));
};

function liveEntries(blocks: Block[], address: string, oldest: number): HistoryEntry[] {
  return blocks
    .filter((b) => b.timestamp >= oldest)
    .flatMap((b) =>
      (b.transfers.eth ?? [])
        .filter((tx) => tx.from === address || tx.to === address)
        .reverse()
        .map((tx): HistoryEntry => {
          const outgoing = tx.from === address;
          return {
            hash: tx.hash,
            direction: outgoing && tx.to === address ? "self" : outgoing ? "outgoing" : "incoming",
            counterparty: outgoing ? tx.to : tx.from,
            createsContract: tx.to === null,
            eth: tx.amount,
            method: null,
            failed: false,
            timestamp: b.timestamp,
          };
        }),
    );
}

export function useHistory(address: string, oldestFirst: boolean, needsFullScan: boolean) {
  const { blocks } = useFeed();
  const [list, setList] = useState<HistoryEntry[]>([]);
  const [listOldestFirst, setListOldestFirst] = useState(false);
  const [next, setNext] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [balance, setBalance] = useState<number | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [refreshState, setRefreshState] = useState<"idle" | "running" | "failed">("idle");

  const request = useRef<AbortController | null>(null);
  const expanded = useRef(false);
  const latestList = useRef(list);
  useEffect(() => {
    latestList.current = list;
  }, [list]);

  const order = oldestFirst ? "&order=oldest" : "";
  const changing = oldestFirst !== listOldestFirst;

  const applyBalance = useCallback((next: number | null) => {
    if (next === null) return false;
    setBalance(next);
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
          `/api/address/${address}?${page ?? FIRST_PAGE + order}`,
          controller.signal,
        );
        if (!page) applyBalance(data.balance);
        setList((previous) => merge(page ? previous : [], data.transactions));
        setListOldestFirst(oldestFirst);
        setNext(data.next);
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    },
    [address, oldestFirst, order, applyBalance],
  );

  const loadNewer = useCallback(async () => {
    if (oldestFirst) return true;
    try {
      let data = await fetchJson<HistoryResponse>(`/api/address/${address}?${FIRST_PAGE}`);
      const previous = latestList.current;
      if (previous.length && data.next && !overlaps(previous, data.transactions)) {
        // more than one page has arrived since
        data = await fetchJson<HistoryResponse>(`/api/address/${address}?${WIDE_PAGE}`);
        if (!overlaps(previous, data.transactions)) {
          setList(data.transactions);
          setNext(data.next);
          return true;
        }
      }
      setList((current) => {
        const next = merge(data.transactions, current);
        return next.length === current.length ? current : next;
      });
      return true;
    } catch {
      return false;
    }
  }, [address, oldestFirst]);

  const loadBalance = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const ok = applyBalance(
          (await fetchJson<BalanceResponse>(`/api/address/${address}/balance`, signal)).balance,
        );
        if (ok) setRefreshState((state) => (state === "failed" ? "idle" : state));
        return ok;
      } catch {
        return false;
      }
    },
    [address, applyBalance],
  );

  useEffect(() => {
    expanded.current = false;
    void load(null);
    return () => request.current?.abort();
  }, [load]);

  useEffect(() => {
    if (!needsFullScan || changing || expanded.current || status !== "ready" || !next) return;
    expanded.current = true;
    void load(WIDE_PAGE + order);
  }, [needsFullScan, changing, status, next, order, load]);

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
    if (listOldestFirst) return list;
    const live = liveEntries(blocks, address, list.at(-1)?.timestamp ?? 0);
    const all = merge(list, live);
    if (all.length === list.length) return list;
    const added = all.slice(list.length);
    return [...added, ...list].sort(
      (a, b) => (b.timestamp ?? Infinity) - (a.timestamp ?? Infinity),
    );
  }, [blocks, list, address, listOldestFirst]);

  const refresh = async () => {
    setRefreshState("running");
    const [balanceOk, listOk] = await Promise.all([
      loadBalance(),
      list.length || status === "ready" ? loadNewer() : load(null).then(() => true),
      new Promise((r) => setTimeout(r, MIN_SPIN)),
    ]);
    setRefreshState(balanceOk && listOk ? "idle" : "failed");
  };

  return {
    transactions,
    balance,
    status,
    changing,
    updatedAt,
    refreshState,
    refresh,
    hasMore: next !== null,
    loadMore: () => void load(list.length ? next : null),
  };
}
