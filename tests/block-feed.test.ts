import assert from "node:assert/strict";
import { test } from "node:test";
import { hexToNumber, numberToHex, padHex, type Hex } from "viem";
import { blockFeed } from "../lib/block-feed";
import { TRANSFER_TOPIC } from "../lib/tokens";
import type { Block, FeedMessage } from "../lib/types";

const HEAD = 100;
const FROM = padHex("0x1", { size: 20 });
const TO = padHex("0x2", { size: 20 });
const BINANCE = "0x28c6c06298d514db089934071355e5743bf21d60";
const USDT = "0xdac17f958d2ee523a2206206994597c13d831ec7";
const blockHash = (number: number) => padHex(numberToHex(number), { size: 32 });
const txHash = (number: number, index: number) =>
  padHex(numberToHex(number * 1000 + index), { size: 32 });

function rpcResult(method: string, [param]: unknown[], receiptsReady: boolean) {
  if (method === "eth_blockNumber") return numberToHex(HEAD);
  const number = method.startsWith("eth_getBlock") ? hexToNumber(param as Hex) : 0;
  if (method === "eth_getBlockByNumber") {
    return {
      number: numberToHex(number),
      hash: blockHash(number),
      parentHash: blockHash(number - 1),
      timestamp: numberToHex(number * 12),
      baseFeePerGas: "0x1",
      transactions: [0, 1].map((index) => ({
        hash: txHash(number, index),
        from: FROM,
        to: TO,
        value: numberToHex(10n ** 18n),
        transactionIndex: numberToHex(index),
      })),
    };
  }
  if (method === "eth_getBlockReceipts") {
    if (number === HEAD && !receiptsReady) return null;
    return [0, 1].map((index) => ({
      transactionHash: txHash(number, index),
      transactionIndex: numberToHex(index),
      status: index === 0 ? "0x1" : "0x0",
      logs:
        index === 0
          ? [
              {
                address: USDT,
                topics: [TRANSFER_TOPIC, padHex(FROM, { size: 32 }), padHex(BINANCE, { size: 32 })],
                data: padHex(numberToHex(2_500_000n), { size: 32 }),
                logIndex: "0x7",
              },
            ]
          : [],
    }));
  }
  return null;
}

test("holds a block back until its failed transfers are known", async (t) => {
  let receiptsReady = false;
  let attempts = 0;
  t.mock.timers.enable({ apis: ["setTimeout"] });
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async (_url: unknown, init?: RequestInit) => {
    if (!init?.body) return new Response(null, { status: 500 });
    const { id, method, params = [] } = JSON.parse(String(init.body));
    if (method === "eth_getBlockReceipts" && hexToNumber(params[0]) === HEAD) attempts++;
    return Response.json({ jsonrpc: "2.0", id, result: rpcResult(method, params, receiptsReady) });
  });

  const seen = new Map<number, Block>();
  const unsubscribe = blockFeed.subscribe((message: FeedMessage) => {
    if (message.type === "blocks") for (const b of message.blocks) seen.set(b.number, b);
  });
  t.after(unsubscribe);
  const advanceUntil = async (done: () => boolean) => {
    for (let i = 0; i < 400 && !done(); i++) {
      for (let j = 0; j < 10; j++) await new Promise((r) => setImmediate(r));
      t.mock.timers.tick(100);
    }
  };

  await advanceUntil(() => attempts > 6 || seen.has(HEAD));
  assert.ok(seen.has(HEAD - 1));
  assert.ok(!seen.has(HEAD), "published without receipts");

  receiptsReady = true;
  await advanceUntil(() => seen.has(HEAD));
  assert.deepEqual(
    seen.get(HEAD)?.transfers.eth?.map((tx) => tx.hash),
    [txHash(HEAD, 0)],
  );
  assert.deepEqual(seen.get(HEAD)?.transfers.usdt, [
    { hash: txHash(HEAD, 0), from: FROM, to: BINANCE, amount: 2.5, index: 0, log: 7 },
  ]);

  const { blocks, exchanges } = blockFeed.flows.summary("usdt", HEAD * 12).day;
  assert.equal(blocks, 10);
  assert.deepEqual(exchanges, [
    { exchange: "Binance", in: 25, out: 0, inCount: 10, outCount: 0 },
  ]);
});
