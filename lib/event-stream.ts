import { constants, deflateRawSync } from "node:zlib";
import type { FeedMessage } from "./types";

const HEARTBEAT_INTERVAL = 15_000;
const GZIP_HEADER = new Uint8Array([31, 139, 8, 0, 0, 0, 0, 0, 0, 255]);

const encode = (text: string) => new TextEncoder().encode(text);

// every piece ends on a byte boundary, so packed pieces can be joined in any order
const deflate = (bytes: Uint8Array): Uint8Array =>
  deflateRawSync(bytes, { finishFlush: constants.Z_SYNC_FLUSH });

// pieces are packed once and the bytes are shared, so a waiting client costs almost no memory
function createFormat(pack: (bytes: Uint8Array) => Uint8Array, header: Uint8Array[]) {
  const piece = (text: string) => pack(encode(text));
  const opening = piece('data: {"type":"blocks","blocks":[');
  const comma = piece(",");
  const closing = piece("]}\n\n");

  const packed = new WeakMap<object, Uint8Array>();
  const packOnce = (source: object, text: () => string) => {
    let bytes = packed.get(source);
    if (!bytes) packed.set(source, (bytes = piece(text())));
    return bytes;
  };

  const encodeMessage = (message: FeedMessage): Uint8Array[] => {
    if (message.type !== "blocks") {
      const source = message.type === "prices" ? message.prices : message;
      return [packOnce(source, () => `data: ${JSON.stringify(message)}\n\n`)];
    }
    const chunks = message.blocks.flatMap((block, i) => {
      const bytes = packOnce(block, () => JSON.stringify(block));
      return i ? [comma, bytes] : [bytes];
    });
    return [opening, ...chunks, closing];
  };
  return { header, heartbeat: [piece(": heartbeat\n\n")], encodeMessage };
}

// a client that leaves maxUnsent bytes unread is disconnected, in both formats after about 30 blocks
export const PLAIN = { ...createFormat((bytes) => bytes, []), maxUnsent: 2_000_000 };
export const GZIP = { ...createFormat(deflate, [GZIP_HEADER]), maxUnsent: 600_000 };

type Subscribe = (listener: (message: FeedMessage) => void) => () => void;

export function createEventStream(
  subscribe: Subscribe,
  signal: AbortSignal,
  onEnd: () => void,
  { header, heartbeat, encodeMessage, maxUnsent } = PLAIN,
) {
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

        write(header);
        const unsubscribe = subscribe((message) => write(encodeMessage(message)));
        const timer = setInterval(() => write(heartbeat), HEARTBEAT_INTERVAL);
        starting = false;
        stop = () => {
          open = false;
          clearInterval(timer);
          unsubscribe();
        };
        if (signal.aborted) end();
        else signal.addEventListener("abort", end, { once: true });
      },
      cancel: end,
    },
    new ByteLengthQueuingStrategy({ highWaterMark: maxUnsent }),
  );
}
