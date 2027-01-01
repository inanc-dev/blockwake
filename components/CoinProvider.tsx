"use client";

import { createContext, useContext, useState } from "react";
import type { Coin } from "@/lib/coins";

const CoinContext = createContext<readonly [Coin, (coin: Coin) => void]>(["eth", () => {}]);
export const useCoin = () => useContext(CoinContext);

export function CoinProvider({ children }: { children: React.ReactNode }) {
  const state = useState<Coin>("eth");
  return <CoinContext value={state}>{children}</CoinContext>;
}
