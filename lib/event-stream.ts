import type { Block, FeedMessage } from "./types";

// a client that leaves this many bytes unread is disconnected
export const MAX_UNSENT = 1_000_000;

const encode = (text: string) => new TextEncoder().encode(text);
const OPENING = encode('data: {"type":"blocks","blocks":[');
const COMMA = encode(",");
const CLOSING = encode("]}\n\n");
const HEARTBEAT = [encode(": heartbeat\n\n")];
const HEARTBEAT_INTERVAL = 15_000;

const encodedBlocks = new WeakMap<Block, Uint8Array>();

// blocks are encoded once and the bytes are shared, so a waiting client costs almost no memory
export function encodeMessage(message: FeedMessage): Uint8Array[] {
  if (message.type !== "blocks") return [encode(`data: ${JSON.stringify(message)}\n\n`)];
  const chunks = message.blocks.flatMap((block, i) => {
    let bytes = encodedBlocks.get(block);
    if (!bytes) encodedBlocks.set(block, (bytes = encode(JSON.stringify(block))));
    return i ? [COMMA, bytes] : [bytes];
  });
  return [OPENING, ...chunks, CLOSING];
}

type Subscribe = (listener: (message: FeedMessage) => void) => () => void;

export function createEventStream(subscribe: Subscribe, signal: AbortSignal, onEnd: () => void) {
  let stop = () => {};
  const end = () => {
    stop();
    onEnd();
  };

  return new ReadableStream<Uint8Array>(
    {
      start(controller) {
        let open = true;
        // the first messages carry the recent blocks and may exceed the limit on their own
        let starting = true;
        const write = (chunks: Uint8Array[]) => {
          if (!open) return;
          if (!starting && controller.desiredSize! <= 0) {
            stop();
            // the connection itself still counts as open until the socket closes
            controller.error(new DOMException("client is too slow", "AbortError"));
            return;
          }
          for (const chunk of chunks) controller.enqueue(chunk);
        };

        const unsubscribe = subscribe((message) => write(encodeMessage(message)));
        const heartbeat = setInterval(() => write(HEARTBEAT), HEARTBEAT_INTERVAL);
        starting = false;
        stop = () => {
          open = false;
          clearInterval(heartbeat);
          unsubscribe();
        };
        if (signal.aborted) end();
        else signal.addEventListener("abort", end, { once: true });
      },
      cancel: end,
    },
    new ByteLengthQueuingStrategy({ highWaterMark: MAX_UNSENT }),
  );
}
