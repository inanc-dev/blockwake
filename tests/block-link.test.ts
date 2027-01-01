import assert from "node:assert/strict";
import { test } from "node:test";
import { blockIn, withBlock } from "../lib/block-link";

const SITE = "https://example.com/";

test("reads the block number of a link", () => {
  assert.equal(blockIn(`${SITE}?block=20000000`), 20_000_000);
  assert.equal(blockIn(`${SITE}?tx=0x12&block=46147`), 46_147);
});

test("ignores numbers that cannot be a block with transactions", () => {
  for (const value of ["", "abc", "5", "-1", "1e7", "20.000.000", "0x10", "1234567890"]) {
    assert.equal(blockIn(`${SITE}?block=${value}`), null, value);
  }
  assert.equal(blockIn(SITE), null);
});

test("changes only the block in an address", () => {
  assert.equal(withBlock(SITE, 20_000_000), `${SITE}?block=20000000`);
  assert.equal(withBlock(`${SITE}?block=1&tx=0x12`, 20_000_000), `${SITE}?block=20000000&tx=0x12`);
  assert.equal(withBlock(`${SITE}?block=20000000`, null), SITE);
});
