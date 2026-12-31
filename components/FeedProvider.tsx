"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Block, FeedMessage } from "@/lib/types";

const KEPT_BLOCKS = 60;

type Feed = {
  blocks: Block[];
  connected: boolean;
  healthy: boolean;
  ethUsd: number | null;
};
const FeedContext = createContext<Feed>({
  blocks: [],
  connected: false,
  healthy: true,
  ethUsd: null,
});
export const useFeed = () => useContext(FeedContext);

export function FeedProvider({ children }: { children: React.ReactNode }) {
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [connected, setConnected] = useState(false);
  const [healthy, setHealthy] = useState(true);
  const [ethUsd, setEthUsd] = useState<number | null>(null);

  useEffect(() => {
    const source = new EventSource("/api/stream");
    source.onopen = () => {
      setConnected(true);
      setHealthy(true);
    };
    source.onerror = () => setConnected(false);
    source.onmessage = (event) => {
      const message = JSON.parse(event.data) as FeedMessage;
      if (message.type === "source") return setHealthy(message.healthy);
      if (message.type === "price") return setEthUsd(message.ethUsd);
      setBlocks((previous) => {
        const byNumber = new Map(previous.map((b) => [b.number, b]));
        for (const b of message.blocks) byNumber.set(b.number, b);
        return [...byNumber.values()].sort((a, b) => b.number - a.number).slice(0, KEPT_BLOCKS);
      });
    };
    return () => source.close();
  }, []);

  const value = useMemo(
    () => ({ blocks, connected, healthy, ethUsd }),
    [blocks, connected, healthy, ethUsd],
  );
  return <FeedContext value={value}>{children}</FeedContext>;
}
