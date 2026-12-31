import { blockFeed } from "@/lib/block-feed";
import { openConnection } from "@/lib/connections";
import { createEventStream } from "@/lib/event-stream";
import { checkRateLimit, clientAddress } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const limited = checkRateLimit(request, "stream", 30);
  if (limited) return limited;

  const release = openConnection(clientAddress(request));
  if (!release) {
    return Response.json(
      { error: "too-many-connections" },
      { status: 503, headers: { "Retry-After": "30" } },
    );
  }

  const stream = createEventStream(
    (listener) => blockFeed.subscribe(listener),
    request.signal,
    release,
  );
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
