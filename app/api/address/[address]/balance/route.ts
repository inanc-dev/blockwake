import { isAddress } from "viem";
import { getBalances } from "@/lib/balances";
import { checkRateLimit } from "@/lib/rate-limit";
import { chargeTo } from "@/lib/rpc-budget";
import type { BalanceResponse } from "@/lib/types";

export const runtime = "nodejs";

type Context = { params: Promise<{ address: string }> };

export const GET = (request: Request, context: Context) =>
  chargeTo(request, () => respond(request, context));

async function respond(request: Request, { params }: Context) {
  const limited = checkRateLimit(request, "balance", 120);
  if (limited) return limited;

  const address = (await params).address.toLowerCase();
  if (!isAddress(address)) return Response.json({ error: "invalid-request" }, { status: 400 });
  return Response.json({ balances: await getBalances(address) } satisfies BalanceResponse);
}
