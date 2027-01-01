import { formatEther, formatGwei, numberToHex, type Hex } from "viem";
import { ethClient } from "./eth";
import { readTokenTransfers, type Log } from "./token-transfers";
import type { Block } from "./types";

type Receipt = { transactionHash: Hex; status?: Hex; logs: Log[] };

// receipts can lag slightly behind the block
async function fetchReceipts(
  number: number,
  attempts: number,
  isEmpty: Promise<boolean>,
  client: typeof ethClient,
) {
  for (let i = 0; i < attempts; i++) {
    if (i > 0) await new Promise((r) => setTimeout(r, 700));
    const receipts = await client
      .request<{
        Method: "eth_getBlockReceipts";
        Parameters: [Hex];
        ReturnType: Receipt[] | null;
      }>({ method: "eth_getBlockReceipts", params: [numberToHex(number)] })
      .catch(() => null);
    if (receipts?.length) return receipts;
    if (await isEmpty) return [];
  }
  return null;
}

export async function fetchBlock(number: number, attempts = 3, client = ethClient) {
  const loading = client.getBlock({ blockNumber: BigInt(number), includeTransactions: true });
  const isEmpty = loading.then((b) => !b.transactions.length);
  const [b, receipts] = await Promise.all([
    loading,
    fetchReceipts(number, attempts, isEmpty, client),
  ]);
  const failed = new Set(receipts?.filter((r) => r.status === "0x0").map((r) => r.transactionHash));
  const block: Block = {
    number,
    hash: b.hash,
    parentHash: b.parentHash,
    timestamp: Number(b.timestamp),
    transactionCount: b.transactions.length,
    baseFeeGwei: Number(formatGwei(b.baseFeePerGas ?? 0n)),
    transactions: b.transactions
      .filter((tx) => tx.value > 0n && !failed.has(tx.hash))
      .map((tx) => ({
        hash: tx.hash,
        from: tx.from,
        to: tx.to,
        eth: Number(formatEther(tx.value)),
        index: tx.transactionIndex ?? 0,
      })),
    tokens: readTokenTransfers(receipts?.flatMap((r) => r.logs) ?? []),
  };
  return { block, receiptsMissing: receipts === null };
}
