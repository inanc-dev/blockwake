import { isAsset } from "@/lib/assets";
import { blockFeed } from "@/lib/block-feed";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ asset: string }> }) {
  const limited = checkRateLimit(request, "flows", 60);
  if (limited) return limited;

  const { asset } = await params;
  if (!isAsset(asset)) return Response.json({ error: "invalid-request" }, { status: 400 });
  return Response.json(blockFeed.flows.summary(asset, Date.now() / 1000), {
    headers: { "Cache-Control": "no-store" },
  });
}
