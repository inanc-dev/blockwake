import assert from "node:assert/strict";
import { test } from "node:test";
import { trimActivity } from "../lib/activity";

const entry = (address: string, amount: number, timestamp: number) => ({
  address,
  counterparty: "0xf",
  incoming: true,
  coin: "usdt" as const,
  amount,
  timestamp,
});
const small = (address: string, count: number, from = 1000) =>
  Array.from({ length: count }, (_, i) => entry(address, 5, from + i));
const from300 = { direction: "all" as const, min: 300, max: null };

test("keeps a large transfer among many small ones", () => {
  const large = entry("0xa", 5_000_000, 1);
  const kept = trimActivity([large, ...small("0xa", 500)], [{ address: "0xa", rule: from300 }], {});
  assert.equal(kept.length, 100);
  assert.equal(kept.at(-1), large);
});

test("still shows the newest small transfers of a wallet full of large ones", () => {
  const large = Array.from({ length: 200 }, (_, i) => entry("0xa", 1000, i));
  const kept = trimActivity(
    [...large, ...small("0xa", 50)],
    [{ address: "0xa", rule: from300 }],
    {},
  );
  assert.equal(kept.filter((item) => item.amount === 5).length, 20);
  assert.equal(kept.filter((item) => item.amount === 1000).length, 80);
  assert.equal(kept[20].timestamp, 199, "the newest of the large ones");
});

test("does not let a busy address push out a quiet one", () => {
  const quiet = entry("0xb", 2, 1);
  const kept = trimActivity(
    [quiet, ...small("0xa", 500)],
    [{ address: "0xa" }, { address: "0xb" }],
    {},
  );
  assert.ok(kept.includes(quiet));
});

test("sorts by time and keeps everything when there is room", () => {
  const kept = trimActivity([...small("0xa", 3)], [{ address: "0xa", rule: from300 }], {});
  assert.deepEqual(
    kept.map((item) => item.timestamp),
    [1002, 1001, 1000],
  );
});
