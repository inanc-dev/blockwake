import { isAddress } from "viem";
import { getMissed } from "@/lib/history";
import { checkRateLimit } from "@/lib/rate-limit";
import type { MissedResponse } from "@/lib/types";

export const runtime = "nodejs";

type Context = { params: Promise<{ address: string }> };

export async function GET(request: Request, { params }: Context) {
  const limited = checkRateLimit(request, "missed", 20);
  if (limited) return limited;

  const address = (await params).address.toLowerCase();
  const p = new URL(request.url).searchParams;
  const [after, before] = [Number(p.get("after")), Number(p.get("before"))];
  const valid = Number.isSafeInteger(after) && Number.isSafeInteger(before) && after > 0;
  if (!isAddress(address) || !valid || before - after < 2) {
    return Response.json({ error: "invalid-request" }, { status: 400 });
  }

  try {
    const transfers = await getMissed(address, after, before);
    return Response.json({ transfers } satisfies MissedResponse);
  } catch (error) {
    console.error("Could not read history:", error instanceof Error ? error.message : error);
    return Response.json({ error: "source" }, { status: 502 });
  }
}
