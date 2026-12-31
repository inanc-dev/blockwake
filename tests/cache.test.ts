import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { createCache } from "../lib/cache";

test("shares one load between calls until it expires", async (t) => {
  t.mock.timers.enable({ apis: ["Date"] });
  const load = mock.fn(async () => 1);
  const cached = createCache<number>(1_000);

  await Promise.all([cached("a", load), cached("a", load)]);
  await cached("a", load);
  assert.equal(load.mock.callCount(), 1);

  t.mock.timers.tick(1_001);
  await cached("a", load);
  assert.equal(load.mock.callCount(), 2);
});

test("does not keep failures", async () => {
  const cached = createCache<string>(1_000);
  await assert.rejects(cached("a", () => Promise.reject(new Error("down"))));
  assert.equal(await cached("a", async () => "ok"), "ok");
});

test("drops the oldest entry when full", async () => {
  const cached = createCache<number>(60_000);
  const load = mock.fn(async () => 1);
  for (let i = 0; i <= 100; i++) await cached(String(i), load);

  await cached("100", load);
  assert.equal(load.mock.callCount(), 101);
  await cached("0", load);
  assert.equal(load.mock.callCount(), 102);
});
