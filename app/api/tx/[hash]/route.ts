import {
  formatEther,
  isHash,
  TransactionNotFoundError,
  TransactionReceiptNotFoundError,
} from "viem";
import { ethClient } from "@/lib/eth";
import { checkRateLimit } from "@/lib/rate-limit";
import type { TransactionDetail } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ hash: string }> }) {
  const limited = checkRateLimit(request, "tx", 60);
  if (limited) return limited;

  const { hash } = await params;
  if (!isHash(hash)) return Response.json({ error: "invalid-request" }, { status: 400 });

  try {
    const tx = await ethClient.getTransaction({ hash });
    const [receipt, block] = await Promise.all([
      ethClient.getTransactionReceipt({ hash }).catch((error) => {
        if (error instanceof TransactionReceiptNotFoundError) return null;
        throw error;
      }),
      tx.blockNumber === null ? null : ethClient.getBlock({ blockNumber: tx.blockNumber }),
    ]);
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
    } satisfies TransactionDetail);
  } catch (error) {
    if (error instanceof TransactionNotFoundError) {
      return Response.json({ error: "not-found" }, { status: 404 });
    }
    console.error("Could not read transaction:", error instanceof Error ? error.message : error);
    return Response.json({ error: "source" }, { status: 502 });
  }
}
