import { formatEther, formatGwei, numberToHex, type Hex } from "viem";
import { ethClient } from "./eth";
import { readTransfer } from "./tokens";
import type { Block, Transfer } from "./types";

type Receipt = {
  transactionHash: Hex;
  transactionIndex: Hex;
  status?: Hex;
  logs: { address: Hex; topics: Hex[]; data: Hex; logIndex: Hex }[];
};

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

// the receipts are needed anyway, so tokens cost no extra calls
function tokenTransfers(receipts: Receipt[]) {
  const transfers: Block["transfers"] = {};
  for (const { transactionHash, transactionIndex, logs } of receipts) {
    for (const log of logs) {
      const transfer = readTransfer(log);
      if (!transfer) continue;
      const { asset, ...rest } = transfer;
      (transfers[asset] ??= []).push({
        hash: transactionHash,
        ...rest,
        index: Number(transactionIndex),
        log: Number(log.logIndex),
      });
    }
  }
  return transfers;
}

export async function fetchBlock(number: number, attempts = 3, client = ethClient) {
  const loading = client.getBlock({ blockNumber: BigInt(number), includeTransactions: true });
  const isEmpty = loading.then((b) => !b.transactions.length);
  const [b, receipts] = await Promise.all([
    loading,
    fetchReceipts(number, attempts, isEmpty, client),
  ]);
  const failed = new Set(
    receipts?.filter((r) => r.status === "0x0").map((r) => r.transactionHash),
  );
  const eth: Transfer[] = b.transactions
    .filter((tx) => tx.value > 0n && !failed.has(tx.hash))
    .map((tx) => ({
      hash: tx.hash,
      from: tx.from,
      to: tx.to,
      amount: Number(formatEther(tx.value)),
      index: tx.transactionIndex ?? 0,
    }));
  const block: Block = {
    number,
    hash: b.hash,
    parentHash: b.parentHash,
    timestamp: Number(b.timestamp),
    transactionCount: b.transactions.length,
    baseFeeGwei: Number(formatGwei(b.baseFeePerGas ?? 0n)),
    transfers: { eth, ...tokenTransfers(receipts ?? []) },
  };
  return { block, receiptsMissing: receipts === null };
}
