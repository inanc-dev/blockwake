"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Prices } from "@/lib/coins";
import type { Block, FeedMessage } from "@/lib/types";

const KEPT_BLOCKS = 60;
const RETRY_DELAY = 15_000;

type Feed = {
  blocks: Block[];
  connected: boolean;
  healthy: boolean;
  prices: Prices;
  ethUsd: number | null;
};
const FeedContext = createContext<Feed>({
  blocks: [],
  connected: false,
  healthy: true,
  prices: {},
  ethUsd: null,
});
export const useFeed = () => useContext(FeedContext);

export function FeedProvider({ children }: { children: React.ReactNode }) {
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [connected, setConnected] = useState(false);
  const [healthy, setHealthy] = useState(true);
  const [prices, setPrices] = useState<Prices>({});

  useEffect(() => {
    let source: EventSource;
    let retry: ReturnType<typeof setTimeout>;
    const onMessage = (event: MessageEvent<string>) => {
      const message = JSON.parse(event.data) as FeedMessage;
      if (message.type === "source") return setHealthy(message.healthy);
      if (message.type === "prices") return setPrices(message.prices);
      setBlocks((previous) => {
        const byNumber = new Map(previous.map((b) => [b.number, b]));
        for (const b of message.blocks) byNumber.set(b.number, b);
        return [...byNumber.values()].sort((a, b) => b.number - a.number).slice(0, KEPT_BLOCKS);
      });
    };
    const connect = () => {
      source = new EventSource("/api/stream");
      source.onopen = () => {
        setConnected(true);
        setHealthy(true);
      };
      source.onmessage = onMessage;
      source.onerror = () => {
        setConnected(false);
        // the browser reconnects by itself, but gives up when the server answers with an error
        if (source.readyState !== EventSource.CLOSED) return;
        retry = setTimeout(connect, RETRY_DELAY * (1 + Math.random()));
      };
    };
    connect();
    return () => {
      clearTimeout(retry);
      source.close();
    };
  }, []);

  const value = useMemo(
    () => ({ blocks, connected, healthy, prices, ethUsd: prices.eth ?? null }),
    [blocks, connected, healthy, prices],
  );
  return <FeedContext value={value}>{children}</FeedContext>;
}
