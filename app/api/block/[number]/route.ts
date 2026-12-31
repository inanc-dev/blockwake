import { fetchBlock } from "@/lib/block";
import { createCache } from "@/lib/cache";
import { ethClient } from "@/lib/eth";
import { checkRateLimit } from "@/lib/rate-limit";
import { FIRST_BLOCK } from "@/lib/search";
import type { Block } from "@/lib/types";

export const runtime = "nodejs";

const cached = createCache<Block>(5 * 60_000);

async function load(number: number) {
  const { block, receiptsMissing } = await fetchBlock(number, 6);
  if (receiptsMissing) throw new Error(`no receipts for block ${number}`);
  return block;
}

export async function GET(request: Request, { params }: { params: Promise<{ number: string }> }) {
  const limited = checkRateLimit(request, "block", 30);
  if (limited) return limited;

  const raw = (await params).number;
  const number = Number(raw);
  if (!/^\d{1,9}$/.test(raw) || number < FIRST_BLOCK) {
    return Response.json({ error: "invalid-request" }, { status: 400 });
  }

  try {
    if (number > Number(await ethClient.getBlockNumber())) {
      return Response.json({ error: "not-found" }, { status: 404 });
    }
    return Response.json(await cached(String(number), () => load(number)));
  } catch (error) {
    console.error("Could not read block:", error instanceof Error ? error.message : error);
    return Response.json({ error: "source" }, { status: 502 });
  }
}
