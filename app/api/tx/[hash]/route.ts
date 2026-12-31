import {
  formatEther,
  formatGwei,
  isHash,
  TransactionNotFoundError,
  TransactionReceiptNotFoundError,
  type Log,
} from "viem";
import { lookupClient } from "@/lib/eth";
import { checkRateLimit } from "@/lib/rate-limit";
import { chargeTo } from "@/lib/rpc-budget";
import { describeCall, findSignatures } from "@/lib/signatures";
import { readTransfer, TRANSFER_TOPIC } from "@/lib/tokens";
import type { TransactionDetail } from "@/lib/types";

export const runtime = "nodejs";

const MAX_TOKENS = 20;
const MAX_EVENTS = 12;

function countEvents(logs: Log[]) {
  const counts = new Map<string, number>();
  for (const { topics } of logs) {
    if (topics[0]) counts.set(topics[0], (counts.get(topics[0]) ?? 0) + 1);
  }
  return [...counts].slice(0, MAX_EVENTS);
}

type Context = { params: Promise<{ hash: string }> };

export const GET = (request: Request, context: Context) =>
  chargeTo(request, () => respond(request, context));

async function respond(request: Request, { params }: Context) {
  const limited = checkRateLimit(request, "tx", 60);
  if (limited) return limited;

  const { hash } = await params;
  if (!isHash(hash)) return Response.json({ error: "invalid-request" }, { status: 400 });

  try {
    const tx = await lookupClient.getTransaction({ hash });
    const [receipt, block] = await Promise.all([
      lookupClient.getTransactionReceipt({ hash }).catch((error) => {
        if (error instanceof TransactionReceiptNotFoundError) return null;
        throw error;
      }),
      tx.blockNumber === null ? null : lookupClient.getBlock({ blockNumber: tx.blockNumber }),
    ]);
    const logs = receipt?.logs ?? [];
    const events = countEvents(logs);
    const selector = tx.to && tx.input.length >= 10 ? [tx.input.slice(0, 10)] : [];
    const signatures = await findSignatures(
      selector,
      events.map(([topic]) => topic),
    );
    const tokens = logs.flatMap((log) => readTransfer(log) ?? []);
    const allTransfers = logs.filter((log) => log.topics[0] === TRANSFER_TOPIC).length;
    return Response.json({
      hash,
      from: tx.from,
      to: tx.to ?? receipt?.contractAddress ?? null,
      createsContract: tx.to === null,
      contractCall: tx.input !== "0x",
      eth: Number(formatEther(tx.value)),
      status: !receipt ? "pending" : receipt.status === "reverted" ? "failed" : "confirmed",
      fee: receipt ? Number(formatEther(receipt.gasUsed * receipt.effectiveGasPrice)) : null,
      blockNumber: tx.blockNumber === null ? null : Number(tx.blockNumber),
      timestamp: block ? Number(block.timestamp) : null,
      position: tx.transactionIndex,
      nonce: tx.nonce,
      type: tx.type,
      gasLimit: Number(tx.gas),
      gasUsed: receipt ? Number(receipt.gasUsed) : null,
      gasPriceGwei: receipt ? Number(formatGwei(receipt.effectiveGasPrice)) : null,
      method: selector.length ? describeCall(tx.input, signatures.get(selector[0]) ?? []) : null,
      events: events.map(([topic, count]) => ({
        topic,
        signature: signatures.get(topic)?.[0] ?? null,
        count,
      })),
      tokens: tokens.slice(0, MAX_TOKENS),
      otherTokens: allTransfers - Math.min(tokens.length, MAX_TOKENS),
      signature: tx.r && tx.s ? { r: tx.r, s: tx.s, v: String(tx.yParity ?? tx.v) } : null,
    } satisfies TransactionDetail);
  } catch (error) {
    if (error instanceof TransactionNotFoundError) {
      return Response.json({ error: "not-found" }, { status: 404 });
    }
    console.error("Could not read transaction:", error instanceof Error ? error.message : error);
    return Response.json({ error: "source" }, { status: 502 });
  }
}
