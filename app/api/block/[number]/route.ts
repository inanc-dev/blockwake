import { fetchBlock } from "@/lib/block";
import { createCache } from "@/lib/cache";
import { lookupClient } from "@/lib/eth";
import { checkRateLimit } from "@/lib/rate-limit";
import { chargeTo } from "@/lib/rpc-budget";
import { FIRST_BLOCK } from "@/lib/search";
import type { Block } from "@/lib/types";

export const runtime = "nodejs";

const cached = createCache<Block>(5 * 60_000);

async function load(number: number) {
  const { block, receiptsMissing } = await fetchBlock(number, 6, lookupClient);
  if (receiptsMissing) throw new Error(`no receipts for block ${number}`);
  return block;
}

type Context = { params: Promise<{ number: string }> };

export const GET = (request: Request, context: Context) =>
  chargeTo(request, () => respond(request, context));

async function respond(request: Request, { params }: Context) {
  const limited = checkRateLimit(request, "block", 30);
  if (limited) return limited;

  const raw = (await params).number;
  const number = Number(raw);
  if (!/^\d{1,9}$/.test(raw) || number < FIRST_BLOCK) {
    return Response.json({ error: "invalid-request" }, { status: 400 });
  }

  try {
    if (number > Number(await lookupClient.getBlockNumber())) {
      return Response.json({ error: "not-found" }, { status: 404 });
    }
    return Response.json(await cached(String(number), () => load(number)));
  } catch (error) {
    console.error("Could not read block:", error instanceof Error ? error.message : error);
    return Response.json({ error: "source" }, { status: 502 });
  }
}
