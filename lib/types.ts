import type { Balances, Coin, Prices, Token } from "./coins";

type Transaction = {
  hash: string;
  from: string;
  to: string | null;
  eth: number;
  index: number;
};

export type TokenTransfer = {
  coin: Token;
  hash: string;
  from: string;
  to: string;
  amount: number;
  index: number;
};

export type Block = {
  number: number;
  hash: string;
  parentHash: string;
  timestamp: number;
  transactionCount: number;
  baseFeeGwei: number;
  transactions: Transaction[];
  tokens: TokenTransfer[];
};

export type HistoryEntry = {
  key: string;
  hash: string;
  direction: "incoming" | "outgoing" | "self";
  counterparty: string | null;
  createsContract: boolean;
  amount: number;
  method: string | null;
  failed: boolean;
  timestamp: number | null;
};

export type MissedTransfer = {
  key: string;
  hash: string;
  coin: Coin;
  incoming: boolean;
  counterparty: string | null;
  amount: number;
  timestamp: number;
};

export type MissedResponse = { transfers: MissedTransfer[] };

export type TransactionDetail = {
  hash: string;
  from: string;
  to: string | null;
  createsContract: boolean;
  contractCall: boolean;
  tokens: TokenTransfer[];
  eth: number;
  status: "confirmed" | "failed" | "pending";
  fee: number | null;
  blockNumber: number | null;
  timestamp: number | null;
};

export type BalanceResponse = { balances: Balances | null };

export type HistoryResponse = {
  balances: Balances | null;
  transactions: HistoryEntry[];
  next: string | null;
};

export type ChartCoin = "eth" | "wbtc";

export type PriceRange = "day" | "week" | "month" | "year";

export type PriceHistory = {
  points: [timestamp: number, price: number][];
  volumes: [timestamp: number, eth: number][];
};

export type FeedMessage =
  | { type: "blocks"; blocks: Block[] }
  | { type: "prices"; prices: Prices }
  | { type: "source"; healthy: boolean };
