import { blockFeed } from "@/lib/block-feed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEARTBEAT_INTERVAL = 15_000;

export function GET(request: Request) {
  const encoder = new TextEncoder();
  let close = () => {};

  const stream = new ReadableStream({
    start(controller) {
      let open = true;
      const write = (text: string) => {
        if (open) controller.enqueue(encoder.encode(text));
      };
      const unsubscribe = blockFeed.subscribe((message) =>
        write(`data: ${JSON.stringify(message)}\n\n`),
      );
      const heartbeat = setInterval(() => write(": heartbeat\n\n"), HEARTBEAT_INTERVAL);

      close = () => {
        open = false;
        clearInterval(heartbeat);
        unsubscribe();
      };
      if (request.signal.aborted) close();
      else request.signal.addEventListener("abort", close);
    },
    cancel: () => close(),
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
