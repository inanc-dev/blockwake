import assert from "node:assert/strict";
import { test } from "node:test";
import { numberToHex, padHex, type Hex } from "viem";
import { inEth, isDust, netGains, returnedToStart, transfersOf } from "../lib/coins";
import { rowSize } from "../lib/size";
import { readTokenTransfers, type Log } from "../lib/token-transfers";
import type { Block } from "../lib/types";

const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const USDT = "0xdAC17F958D2ee523a2206206994597C13D831ec7";
const WBTC = "0x2260fac5e5542a773aa44fbcfedf7c193bc2c599";
const FROM = "0x00000000000000000000000000000000000000aa";
const TO = "0x00000000000000000000000000000000000000bb";
const HASH = padHex("0x1", { size: 32 });

const log = (address: Hex, value: bigint, changes: Partial<Log> = {}): Log => ({
  address,
  topics: [TRANSFER, padHex(FROM, { size: 32 }), padHex(TO, { size: 32 })],
  data: padHex(numberToHex(value), { size: 32 }),
  logIndex: "0x7",
  transactionHash: HASH,
  ...changes,
});

test("reads amounts with the decimals of each token", () => {
  const [usdt, wbtc] = readTokenTransfers([log(USDT, 1_500_000n), log(WBTC, 150_000_000n)]);
  assert.deepEqual(usdt, { coin: "usdt", hash: HASH, from: FROM, to: TO, amount: 1.5, index: 7 });
  assert.equal(wbtc.coin, "wbtc");
  assert.equal(wbtc.amount, 1.5);
});

test("ignores copies of a token, other events and empty transfers", () => {
  const [, from, to] = log(USDT, 1n).topics;
  assert.deepEqual(
    readTokenTransfers([
      log(padHex("0x99", { size: 20 }), 1_000_000n),
      log(USDT, 1_000_000n, { topics: [HASH, from, to] }),
      log(USDT, 1_000_000n, { topics: [TRANSFER, from] }),
      log(USDT, 0n),
      log(USDT, 0n, { data: "0x" }),
    ]),
    [],
  );
});

test("gives every transfer in a transaction its own key", () => {
  const block: Block = {
    number: 1,
    hash: "0x",
    parentHash: "0x",
    timestamp: 0,
    transactionCount: 1,
    baseFeeGwei: 0,
    transactions: [{ hash: HASH, from: FROM, to: null, eth: 2, index: 0 }],
    tokens: readTokenTransfers([
      log(USDT, 1_000_000n, { logIndex: 1 }),
      log(USDT, 2_000_000n, { logIndex: 2 }),
      log(WBTC, 1n, { logIndex: 3 }),
    ]),
  };
  const usdt = transfersOf(block, "usdt");
  assert.deepEqual(
    usdt.map((transfer) => transfer.amount),
    [1, 2],
  );
  assert.equal(new Set(usdt.map((transfer) => transfer.key)).size, 2);
  assert.equal(transfersOf(block, "eth")[0].amount, 2);
  assert.equal(transfersOf(block, "usdc").length, 0);
});

test("compares coins by their value in ETH", () => {
  const prices = { eth: 2_000, usdt: 1 };
  assert.equal(inEth(2_000_000, "usdt", prices), 1_000);
  assert.equal(rowSize(inEth(2_000_000, "usdt", prices))["data-size"], 3);
  assert.equal(inEth(5, "eth", {}), 5);
  assert.equal(inEth(5, "wbtc", prices), 0, "no price yet");
});

test("counts money that passes through a swap once", () => {
  const move = (hash: string, from: string, to: string, amount: number) => ({
    key: `${hash}-${from}-${to}`,
    hash,
    from,
    to,
    amount,
  });
  assert.deepEqual(netGains([move("1", "a", "pool", 100), move("1", "pool", "b", 100)]), [100]);
  assert.deepEqual(netGains([move("1", "a", "b", 100), move("1", "b", "a", 100)]), [], "loan");
  assert.deepEqual(
    netGains([move("1", "a", "b", 100), move("2", "b", "c", 100)]),
    [100, 100],
    "separate payments both count",
  );
  assert.deepEqual(netGains([move("1", "a", "b", 30), move("1", "a", "c", 70)]), [30, 70]);
});

test("recognises a block whose tokens all went back to where they started", () => {
  const move = (index: number, from: string, to: string, amount: number) => ({
    hash: "0x1",
    index,
    coin: "wbtc" as const,
    from,
    to,
    amount,
  });
  const withTokens = (...tokens: Block["tokens"]): Block => ({
    number: 1,
    hash: "0x",
    parentHash: "0x",
    timestamp: 0,
    transactionCount: 1,
    baseFeeGwei: 0,
    transactions: [],
    tokens,
  });
  const loop = [move(0, "a", "b", 0.3), move(1, "b", "a", 0.1), move(2, "b", "a", 0.2)];
  assert.equal(returnedToStart(withTokens(...loop), "wbtc"), true);
  assert.equal(returnedToStart(withTokens(loop[0]), "wbtc"), false);
  assert.equal(returnedToStart(withTokens(), "wbtc"), false, "nothing moved");
});

test("treats less than a dollar as dust", () => {
  const prices = { eth: 2_000, wbtc: 50_000 };
  assert.equal(isDust(0.0004, "eth", prices), true);
  assert.equal(isDust(0.001, "eth", prices), false);
  assert.equal(isDust(0.0004, "wbtc", prices), false);
  assert.equal(isDust(0.0004, "usdt", prices), false, "the price is unknown");
});
