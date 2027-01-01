import assert from "node:assert/strict";
import { test } from "node:test";
import { firstRows, groupByBlock, groupByDay } from "../lib/transfer-groups";
import type { Block } from "../lib/types";

const block = (number: number, ...amounts: number[]): Block => ({
  number,
  hash: `0x${number}`,
  parentHash: "0x",
  timestamp: number * 12,
  transactionCount: amounts.length,
  baseFeeGwei: 1,
  transactions: amounts.map((eth, index) => ({
    hash: `0x${number}-${index}`,
    from: "0xa",
    to: "0xb",
    eth,
    index,
  })),
  tokens: [],
});
const all = () => true;
const amounts = (groups: ReturnType<typeof groupByBlock>) =>
  groups.map(({ transfers }) => transfers.map(({ amount }) => amount));

test("sorts each block by size and leaves out blocks without a match", () => {
  const blocks = [block(3, 1, 5, 2), block(2), block(1, 9)];
  assert.deepEqual(amounts(groupByBlock(blocks, "eth", all)), [[5, 2, 1], [9]]);
  assert.deepEqual(amounts(groupByBlock(blocks, "eth", ({ amount }) => amount > 5)), [[9]]);
  assert.deepEqual(groupByBlock(blocks, "usdt", all), []);
});

test("shows the largest few of each block and keeps the full count", () => {
  const groups = groupByBlock([block(2, 1, 2, 3, 4), block(1, 5, 6, 7)], "eth", all);
  const { shown, hasMore } = firstRows(groups, 2, 10);
  assert.deepEqual(amounts(shown), [
    [4, 3],
    [7, 6],
  ]);
  assert.deepEqual(
    shown.map(({ count }) => count),
    [4, 3],
  );
  assert.equal(hasMore, false);
});

test("stops at the row limit", () => {
  const groups = groupByBlock([block(3, 1, 2, 3), block(2, 4, 5), block(1, 6)], "eth", all);
  const cut = firstRows(groups, 3, 4);
  assert.deepEqual(amounts(cut.shown), [[3, 2, 1], [5]]);
  assert.equal(cut.hasMore, true);
  assert.equal(firstRows(groups, 3, 5).hasMore, true, "another block is left");
  assert.equal(firstRows(groups, 3, 6).hasMore, false);
  assert.deepEqual(firstRows([], 5, 15), { shown: [], hasMore: false });
});

test("groups neighbours by day", () => {
  const entry = (timestamp: number | null) => ({ timestamp });
  const days = groupByDay([entry(null), entry(25), entry(21), entry(19), entry(5)], (timestamp) =>
    String(Math.floor(timestamp / 10)),
  );
  assert.deepEqual(
    days.map(({ day, entries }) => [day, entries.length]),
    [
      [null, 1],
      ["2", 2],
      ["1", 1],
      ["0", 1],
    ],
  );
});
