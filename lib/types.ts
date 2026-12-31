type Transaction = {
  hash: string;
  from: string;
  to: string | null;
  eth: number;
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
};

export type HistoryEntry = {
  hash: string;
  direction: "incoming" | "outgoing" | "self";
  counterparty: string | null;
  createsContract: boolean;
  eth: number;
  method: string | null;
  failed: boolean;
  timestamp: number | null;
};

export type TransactionDetail = {
  hash: string;
  from: string;
  to: string | null;
  createsContract: boolean;
  contractCall: boolean;
  eth: number;
  status: "confirmed" | "failed" | "pending";
  fee: number | null;
  blockNumber: number | null;
  timestamp: number | null;
};

export type BalanceResponse = { balance: number | null };

export type HistoryResponse = {
  balance: number | null;
  transactions: HistoryEntry[];
  next: string | null;
};

export type PriceRange = "day" | "week" | "month" | "year";

export type PriceHistory = {
  points: [timestamp: number, price: number][];
  volumes: [timestamp: number, eth: number][];
};

export type FeedMessage =
  | { type: "blocks"; blocks: Block[] }
  | { type: "price"; ethUsd: number }
  | { type: "source"; healthy: boolean };
