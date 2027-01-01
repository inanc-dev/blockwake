import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { createEventStream, encodeMessage, MAX_UNSENT } from "../lib/event-stream";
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

function setup(first?: FeedMessage) {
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
    const text = Buffer.concat(encodeMessage(message)).toString();
    assert.equal(text, `data: ${JSON.stringify(message)}\n\n`);
  }
});

test("shares the bytes of a block between clients", () => {
  const b = block(1);
  assert.equal(encodeMessage(blocks(b))[1], encodeMessage(blocks(b, block(2)))[1]);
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
