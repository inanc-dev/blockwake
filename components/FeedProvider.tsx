"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { isAsset, type AssetId, type Prices } from "@/lib/assets";
import type { Block, FeedMessage } from "@/lib/types";

const KEPT_BLOCKS = 60;
const RETRY_DELAY = 15_000;
const ASSET_KEY = "blockwake-asset";

type Feed = {
  blocks: Block[];
  connected: boolean;
  healthy: boolean;
  prices: Prices;
  asset: AssetId;
  setAsset: (asset: AssetId) => void;
};
const FeedContext = createContext<Feed>({
  blocks: [],
  connected: false,
  healthy: true,
  prices: {},
  asset: "eth",
  setAsset: () => {},
});
export const useFeed = () => useContext(FeedContext);

export function FeedProvider({ children }: { children: React.ReactNode }) {
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [connected, setConnected] = useState(false);
  const [healthy, setHealthy] = useState(true);
  const [prices, setPrices] = useState<Prices>({});
  const [asset, setAsset] = useState<AssetId>("eth");

  useEffect(() => {
    const stored = localStorage.getItem(ASSET_KEY);
    if (isAsset(stored)) setAsset(stored);
  }, []);

  useEffect(() => {
    let source: EventSource;
    let retry: ReturnType<typeof setTimeout>;
    const onMessage = (event: MessageEvent<string>) => {
      const message = JSON.parse(event.data) as FeedMessage;
      if (message.type === "source") return setHealthy(message.healthy);
      if (message.type === "prices") return setPrices(message.usd);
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
    () => ({
      blocks,
      connected,
      healthy,
      prices,
      asset,
      setAsset: (next: AssetId) => {
        setAsset(next);
        localStorage.setItem(ASSET_KEY, next);
      },
    }),
    [blocks, connected, healthy, prices, asset],
  );
  return <FeedContext value={value}>{children}</FeedContext>;
}
