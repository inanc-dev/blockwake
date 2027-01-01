import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mock, test } from "node:test";
import { constants, gunzipSync } from "node:zlib";
import { acceptsGzip } from "../lib/accepts-gzip";
import { createEventStream, GZIP, PLAIN } from "../lib/event-stream";
import type { Block, FeedMessage } from "../lib/types";

const block = (number: number, size = 0): Block => ({
  number,
  hash: "0x".padEnd(size, "0"),
  parentHash: "0x",
  timestamp: 0,
  transactionCount: 0,
  baseFeeGwei: 0,
  transactions: [],
  tokens: [],
});
const blocks = (...list: Block[]): FeedMessage => ({ type: "blocks", blocks: list });

const MAX_UNSENT = PLAIN.maxUnsent;
// the stream never ends, so it has no gzip trailer
const unzip = (chunks: Uint8Array[]) =>
  gunzipSync(Buffer.concat(chunks), { finishFlush: constants.Z_SYNC_FLUSH }).toString();

function setup(first?: FeedMessage, format = PLAIN) {
  const listeners = new Set<(message: FeedMessage) => void>();
  const connection = new AbortController();
  const onEnd = mock.fn();
  const stream = createEventStream(
    (listener) => {
      listeners.add(listener);
      if (first) listener(first);
      return () => listeners.delete(listener);
    },
    connection.signal,
    onEnd,
    format,
  );
  const send = (message: FeedMessage) => listeners.forEach((listener) => listener(message));
  return { stream, listeners, connection, onEnd, send };
}

test("writes the same event as plain JSON", () => {
  const messages: FeedMessage[] = [
    blocks(),
    blocks(block(1)),
    blocks(block(1), block(2)),
    { type: "prices", prices: { eth: 1 } },
  ];
  for (const message of messages) {
    const text = Buffer.concat(PLAIN.encodeMessage(message)).toString();
    assert.equal(text, `data: ${JSON.stringify(message)}\n\n`);
  }
});

test("shares the bytes of a block between clients", () => {
  const b = block(1);
  const prices = { eth: 1 };
  for (const { encodeMessage } of [PLAIN, GZIP]) {
    assert.equal(encodeMessage(blocks(b))[1], encodeMessage(blocks(b, block(2)))[1]);
    assert.equal(
      encodeMessage({ type: "prices", prices })[0],
      encodeMessage({ type: "prices", prices })[0],
    );
  }
});

test("unzips to the same text, one complete message at a time", () => {
  const messages: FeedMessage[] = [
    { type: "prices", prices: { eth: 1 } },
    blocks(block(1, 50_000), block(2)),
    { type: "source", healthy: false },
    blocks(block(3)),
  ];
  const received = [...GZIP.header];
  let expected = "";
  for (const message of messages) {
    received.push(...GZIP.encodeMessage(message), ...GZIP.heartbeat);
    expected += Buffer.concat([...PLAIN.encodeMessage(message), ...PLAIN.heartbeat]).toString();
    assert.equal(unzip(received), expected);
  }
});

test("starts a compressed stream with one header", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const { stream, send } = setup({ type: "prices", prices: { eth: 1 } }, GZIP);
  send(blocks(block(1)));
  t.mock.timers.tick(15_000);
  const reader = stream.getReader();
  const received: Uint8Array[] = [];
  for (let i = 0; i < 6; i++) received.push((await reader.read()).value!);
  assert.equal(
    unzip(received),
    `data: {"type":"prices","prices":{"eth":1}}\n\ndata: ${JSON.stringify(blocks(block(1)))}\n\n: heartbeat\n\n`,
  );
  await reader.cancel();
});

test("counts compressed bytes when a client does not read", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const { listeners, connection, send } = setup(undefined, GZIP);
  const noise = (number: number) => ({
    ...block(number),
    hash: randomBytes(100_000).toString("hex") as Block["hash"],
  });
  let sent = 0;
  while (listeners.size && sent < 50) send(blocks(noise(sent++)));
  assert.ok(sent > 3 && sent < 10, `disconnected after ${sent} blocks of about 100 KB`);
  connection.abort();
});

test("compresses only for clients that ask for gzip", () => {
  for (const header of ["gzip", "gzip, deflate, br, zstd", "br;q=1, gzip;q=0.5", "deflate,gzip"]) {
    assert.equal(acceptsGzip(header), true, header);
  }
  for (const header of [null, "", "identity", "br", "gzip;q=0", "br, gzip; q=0.0", "x-gzip2"]) {
    assert.equal(acceptsGzip(header), false, String(header));
  }
});

test("disconnects a client that does not read, but counts it until the socket closes", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const { stream, listeners, connection, onEnd, send } = setup();
  for (let i = 0; i < 4; i++) send(blocks(block(i, MAX_UNSENT / 4)));
  assert.equal(listeners.size, 1);

  send(blocks(block(5)));
  assert.equal(listeners.size, 0);
  assert.equal(onEnd.mock.callCount(), 0);
  await assert.rejects(stream.getReader().read(), { name: "AbortError" });

  connection.abort();
  assert.equal(onEnd.mock.callCount(), 1);
});

test("keeps a client that reads, even if the first message is over the limit", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const { stream, listeners, send } = setup(blocks(block(0, MAX_UNSENT * 2)));
  const reader = stream.getReader();
  for (let i = 0; i < 3; i++) await reader.read();
  for (let i = 1; i <= 20; i++) {
    send(blocks(block(i, MAX_UNSENT / 4)));
    for (let j = 0; j < 3; j++) assert.equal((await reader.read()).done, false);
  }
  assert.equal(listeners.size, 1);
  await reader.cancel();
});

test("cleans up when the visitor leaves", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const left = setup();
  left.connection.abort();
  assert.equal(left.listeners.size, 0);
  assert.equal(left.onEnd.mock.callCount(), 1);

  const cancelled = setup();
  await cancelled.stream.cancel();
  assert.equal(cancelled.listeners.size, 0);
  assert.equal(cancelled.onEnd.mock.callCount(), 1);
});
