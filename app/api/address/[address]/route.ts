import { isAddress } from "viem";
import { getBalances } from "@/lib/balances";
import { isCoin } from "@/lib/coins";
import { getHistory, MAX_HISTORY, PAGE_SIZES } from "@/lib/history";
import { checkRateLimit } from "@/lib/rate-limit";
import { chargeTo } from "@/lib/rpc-budget";
import type { HistoryResponse } from "@/lib/types";

export const runtime = "nodejs";

type Context = { params: Promise<{ address: string }> };

export const GET = (request: Request, context: Context) =>
  chargeTo(request, () => respond(request, context));

async function respond(request: Request, { params }: Context) {
  const limited = checkRateLimit(request, "history", 40);
  if (limited) return limited;

  const address = (await params).address.toLowerCase();
  const p = new URL(request.url).searchParams;
  const coin = p.get("coin") ?? "eth";
  const page = Number(p.get("page") ?? 1);
  const size = Number(p.get("size") ?? PAGE_SIZES[0]);
  const until = Number(p.get("until") ?? 0);
  const oldestFirst = p.get("order") === "oldest";

  const valid =
    PAGE_SIZES.includes(size) &&
    Number.isInteger(page) &&
    page >= 1 &&
    page * size <= MAX_HISTORY &&
    Number.isInteger(until) &&
    until >= 0;
  if (!isAddress(address) || !isCoin(coin) || !valid) {
    return Response.json({ error: "invalid-request" }, { status: 400 });
  }

  try {
    const [history, balances] = await Promise.all([
      getHistory({ address, coin, page, size, until, oldestFirst }),
      page === 1 ? getBalances(address) : null,
    ]);
    return Response.json({ ...history, balances } satisfies HistoryResponse);
  } catch (error) {
    console.error("Could not read history:", error instanceof Error ? error.message : error);
    return Response.json({ error: "source" }, { status: 502 });
  }
}
