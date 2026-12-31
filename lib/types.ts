import type { AssetId, Prices } from "./assets";

export type Transfer = {
  hash: string;
  from: string;
  to: string | null;
  amount: number;
  index: number;
  // position of the token event, one transaction can move tokens many times
  log?: number;
};

export type Block = {
  number: number;
  hash: string;
  parentHash: string;
  timestamp: number;
  transactionCount: number;
  baseFeeGwei: number;
  transfers: Partial<Record<AssetId, Transfer[]>>;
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
  position: number | null;
  nonce: number;
  type: string;
  gasLimit: number;
  gasUsed: number | null;
  gasPriceGwei: number | null;
  method: MethodCall | null;
  events: EventSignature[];
  tokens: { asset: AssetId; from: string; to: string; amount: number }[];
  // transfers of tokens that are not in the list of assets
  otherTokens: number;
  signature: { r: string; s: string; v: string } | null;
};

export type MethodCall = {
  selector: string;
  // null when no known signature fits
  signature: string | null;
  args: { type: string; value: string }[];
};

export type EventSignature = { topic: string; signature: string | null; count: number };

export type ExchangeFlow = {
  exchange: string;
  in: number;
  out: number;
  inCount: number;
  outCount: number;
};

export type FlowWindow = { blocks: number; exchanges: ExchangeFlow[] };
export type FlowSummary = { hour: FlowWindow; day: FlowWindow };

export type BalanceResponse = { balance: number | null };

export type HistoryResponse = {
  balance: number | null;
  transactions: HistoryEntry[];
  next: string | null;
};

export type PriceRange = "day" | "week" | "month" | "year";

export type Candle = [
  start: number,
  open: number,
  high: number,
  low: number,
  close: number,
  volume: number,
];

export type PriceHistory = {
  points: [timestamp: number, price: number][];
  volumes: [timestamp: number, eth: number][];
  candles: Candle[];
  candleStep: number;
};

export type FeedMessage =
  | { type: "blocks"; blocks: Block[] }
  | { type: "prices"; usd: Prices }
  | { type: "source"; healthy: boolean };
