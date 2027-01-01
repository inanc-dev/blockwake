import { formatUnits } from "viem";
import { createCache } from "./cache";
import { addKeys, COINS, TOKENS, type Coin } from "./coins";
import { lookupClient } from "./eth";
import type { HistoryEntry, HistoryResponse, MissedTransfer } from "./types";

// For Etherscan use HISTORY_API_URL=https://api.etherscan.io/v2/api?chainid=1 and HISTORY_API_KEY
const SOURCE =
  process.env.HISTORY_API_URL ?? "https://api.routescan.io/v2/network/mainnet/evm/1/etherscan/api";
export const PAGE_SIZES = [50, 1000];
export const MAX_HISTORY = 10_000;

// the keyless limit is 2 requests per second
const REQUEST_GAP = 550;
const MAX_QUEUE_WAIT = 8_000;
// address pages go first, missed transfers can wait
const MAX_MISSED_WAIT = 3_000;
const MISSED_SCANNED = 1_000;
const MISSED_SHOWN = 100;

type RawTransaction = {
  hash: string;
  timeStamp: string;
  from: string;
  to: string;
  contractAddress: string;
  value: string;
  isError?: string;
  methodId?: string;
  functionName?: string;
};

export type HistoryQuery = {
  address: string;
  coin: Coin;
  page: number;
  size: number;
  until: number;
  oldestFirst: boolean;
};

let nextSlot = 0;
async function waitTurn(maxWait = MAX_QUEUE_WAIT) {
  const now = Date.now();
  const slot = Math.max(nextSlot + REQUEST_GAP, now);
  if (slot - now > maxWait) throw new Error("request queue is full");
  nextSlot = slot;
  await new Promise((r) => setTimeout(r, slot - now));
}

function convert(raw: RawTransaction, address: string, coin: Coin): Omit<HistoryEntry, "key"> {
  const to = raw.to || raw.contractAddress || null;
  const decimals = coin === "eth" ? 18 : TOKENS[coin].decimals;
  const outgoing = raw.from.toLowerCase() === address;
  const incoming = to?.toLowerCase() === address;
  const selector = raw.methodId && raw.methodId !== "0x" ? raw.methodId : null;
  return {
    hash: raw.hash,
    direction: outgoing && incoming ? "self" : outgoing ? "outgoing" : "incoming",
    counterparty: outgoing ? to : raw.from,
    createsContract: !raw.to,
    amount: Number(formatUnits(BigInt(raw.value), decimals)),
    method: raw.functionName?.split("(")[0] || selector,
    failed: raw.isError === "1",
    timestamp: Number(raw.timeStamp),
  };
}

const cached = createCache<Omit<HistoryResponse, "balances">>(20_000);

async function request(query: Record<string, string>, maxWait?: number) {
  const url = new URL(SOURCE);
  const { HISTORY_API_KEY: apikey } = process.env;
  const all = { module: "account", ...query, ...(apikey && { apikey }) };
  for (const [name, value] of Object.entries(all)) url.searchParams.set(name, value);

  await waitTurn(maxWait);
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000), cache: "no-store" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  // errors also come back as 200, with a string in result
  const { result } = (await response.json()) as { result: RawTransaction[] | string | null };
  if (!Array.isArray(result)) throw new Error(String(result));
  return result;
}

const cachedMissed = createCache<MissedTransfer[]>(60_000);

export const getMissed = (address: string, after: number, before: number) =>
  cachedMissed([address, after, before].join(), () => loadMissed(address, after, before));

// everything that moved between two blocks, without the two blocks themselves
async function loadMissed(address: string, after: number, before: number) {
  const range = {
    address,
    startblock: String(after + 1),
    endblock: String(before - 1),
    page: "1",
    offset: String(MISSED_SCANNED),
    sort: "desc",
  };
  const plain = await request({ action: "txlist", ...range }, MAX_MISSED_WAIT);
  const tokens = await request({ action: "tokentx", ...range }, MAX_MISSED_WAIT);

  return COINS.flatMap((coin): MissedTransfer[] => {
    const raw =
      coin === "eth"
        ? plain
        : tokens.filter((tx) => tx.contractAddress.toLowerCase() === TOKENS[coin].contract);
    const entries = raw
      .filter((tx) => tx.value !== "0" && tx.isError !== "1")
      .map((tx) => convert(tx, address, coin));
    return addKeys(entries, coin).map((entry) => ({
      key: entry.key,
      hash: entry.hash,
      coin,
      incoming: entry.direction !== "outgoing",
      counterparty: entry.createsContract ? null : entry.counterparty,
      amount: entry.amount,
      timestamp: entry.timestamp!,
    }));
  })
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, MISSED_SHOWN);
}

export const getHistory = (query: HistoryQuery) => cached(JSON.stringify(query), () => load(query));

async function load({ address, coin, page, size, until, oldestFirst }: HistoryQuery) {
  // with a fixed endblock the API serves a stale cached response
  const endBlock = until || Number(await lookupClient.getBlockNumber().catch(() => 999_999_999n));

  const result = await request({
    action: coin === "eth" ? "txlist" : "tokentx",
    ...(coin !== "eth" && { contractaddress: TOKENS[coin].contract }),
    address,
    startblock: "0",
    endblock: String(endBlock),
    page: String(page),
    offset: String(size),
    sort: oldestFirst ? "asc" : "desc",
  });

  const hasNext = result.length === size && (page + 1) * size <= MAX_HISTORY;
  return {
    transactions: addKeys(
      result
        // empty token transfers are spam that imitates known addresses
        .filter((tx) => coin === "eth" || tx.value !== "0")
        .map((tx) => convert(tx, address, coin)),
      coin,
    ),
    next: hasNext
      ? `coin=${coin}&page=${page + 1}&size=${size}&until=${endBlock}${oldestFirst ? "&order=oldest" : ""}`
      : null,
  };
}
