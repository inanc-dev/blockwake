import { getPriceHistory, isPriceRange } from "@/lib/price-history";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ range: string }> }) {
  const limited = checkRateLimit(request, "price", 60);
  if (limited) return limited;

  const { range } = await params;
  if (!isPriceRange(range)) return Response.json({ error: "invalid-request" }, { status: 400 });

  try {
    return Response.json(await getPriceHistory(range), {
      headers: { "Cache-Control": "public, max-age=60" },
    });
  } catch (error) {
    console.error("Could not read price history:", error instanceof Error ? error.message : error);
    return Response.json({ error: "source" }, { status: 502 });
  }
}
