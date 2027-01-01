import { gzipSync } from "node:zlib";
import { acceptsGzip } from "@/lib/accepts-gzip";
import { blockFeed } from "@/lib/block-feed";
import { openConnection } from "@/lib/connections";
import { createEventStream, GZIP, PLAIN } from "@/lib/event-stream";
import { checkRateLimit, clientAddress } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const zipped = async (response: Response) =>
  new Response(gzipSync(await response.arrayBuffer()), response);

export function GET(request: Request) {
  const gzip = acceptsGzip(request.headers.get("accept-encoding"));
  const refuse = (response: Response) => (gzip ? zipped(response) : response);

  const limited = checkRateLimit(request, "stream", 30);
  if (limited) return refuse(limited);

  const release = openConnection(clientAddress(request));
  if (!release) {
    return refuse(
      Response.json(
        { error: "too-many-connections" },
        { status: 503, headers: { "Retry-After": "30" } },
      ),
    );
  }

  const stream = createEventStream(
    (listener) => blockFeed.subscribe(listener),
    request.signal,
    release,
    gzip ? GZIP : PLAIN,
  );
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
      Vary: "Accept-Encoding",
    },
  });
}
