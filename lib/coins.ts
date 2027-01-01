import type { Address } from "viem";
import type { Block, HistoryEntry, TokenTransfer } from "./types";

export const COINS = ["eth", "usdt", "usdc", "wbtc"] as const;
export type Coin = (typeof COINS)[number];
export type Token = Exclude<Coin, "eth">;
export type Balances = Record<Coin, number>;
export type Prices = Partial<Record<Coin, number>>;

export const SYMBOLS: Record<Coin, string> = {
  eth: "ETH",
  usdt: "USDT",
  usdc: "USDC",
  wbtc: "WBTC",
};

export const TOKENS: Record<Token, { contract: Address; decimals: number }> = {
  usdt: { contract: "0xdac17f958d2ee523a2206206994597c13d831ec7", decimals: 6 },
  usdc: { contract: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", decimals: 6 },
  wbtc: { contract: "0x2260fac5e5542a773aa44fbcfedf7c193bc2c599", decimals: 8 },
};

export const isCoin = (value: string): value is Coin => COINS.includes(value as Coin);

export const isDollar = (coin: Coin) => coin === "usdt" || coin === "usdc";

export type Transfer = Pick<TokenTransfer, "hash" | "from" | "amount"> & {
  key: string;
  to: string | null;
};

export function transfersOf(block: Block, coin: Coin): Transfer[] {
  if (coin === "eth") {
    return block.transactions.map(({ hash, from, to, eth }) => ({
      key: hash,
      hash,
      from,
      to,
      amount: eth,
    }));
  }
  // one transaction can move the same coin several times
  return block.tokens
    .filter((transfer) => transfer.coin === coin)
    .map((transfer) => ({ ...transfer, key: `${transfer.hash}-${transfer.index}` }));
}

const SMALLEST_CHANGE = 5e-9;

// a swap passes the same money through several addresses, so count only what each one keeps
export function netGains(transfers: Transfer[]) {
  const changes = new Map<string, number>();
  const add = (hash: string, address: string | null, amount: number) => {
    const id = `${hash}-${address}`;
    changes.set(id, (changes.get(id) ?? 0) + amount);
  };
  for (const { hash, from, to, amount } of transfers) {
    add(hash, from, -amount);
    add(hash, to, amount);
  }
  // sums like 0.1 + 0.2 - 0.3 leave a remainder far below the smallest token unit
  return [...changes.values()].filter((change) => change > SMALLEST_CHANGE);
}

export const movedIn = (block: Block, coin: Coin) =>
  netGains(transfersOf(block, coin)).reduce((sum, gain) => sum + gain, 0);

export const returnedToStart = (block: Block, coin: Coin) =>
  coin !== "eth" && transfersOf(block, coin).length > 0 && movedIn(block, coin) === 0;

export function isDust(amount: number, coin: Coin, prices: Prices) {
  const price = prices[coin];
  return price !== undefined && amount * price < 1;
}

export function inEth(amount: number, coin: Coin, prices: Prices) {
  if (coin === "eth") return amount;
  const price = prices[coin];
  return price && prices.eth ? (amount * price) / prices.eth : 0;
}

// the history source gives no log index, so repeated transfers in a transaction are numbered
export function addKeys(entries: Omit<HistoryEntry, "key">[], coin: Coin): HistoryEntry[] {
  if (coin === "eth") return entries.map((entry) => ({ ...entry, key: entry.hash }));
  const seen = new Map<string, number>();
  return entries.map((entry) => {
    const id = [entry.hash, entry.direction, entry.counterparty, entry.amount].join("-");
    const count = seen.get(id) ?? 0;
    seen.set(id, count + 1);
    return { ...entry, key: `${id}-${count}` };
  });
}
