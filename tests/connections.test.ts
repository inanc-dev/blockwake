import assert from "node:assert/strict";
import { test } from "node:test";
import { openConnection } from "../lib/connections";

test("limits open connections per client and in total", (t) => {
  process.env.MAX_STREAMS_PER_CLIENT = "2";
  process.env.MAX_STREAMS = "3";
  t.after(() => {
    delete process.env.MAX_STREAMS_PER_CLIENT;
    delete process.env.MAX_STREAMS;
  });

  const first = openConnection("a");
  assert.ok(first);
  assert.ok(openConnection("a"));
  assert.equal(openConnection("a"), null, "client limit");
  assert.ok(openConnection("b"));
  assert.equal(openConnection("c"), null, "total limit");

  first();
  first();
  assert.ok(openConnection("c"), "a place is free again");
  assert.equal(openConnection("d"), null, "freeing twice counts once");
});
