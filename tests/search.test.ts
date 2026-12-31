import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSearch } from "../lib/search";

const ADDRESS = "0x28c6c06298d514db089934071355e5743bf21d60";
const HASH = `0x${"ab12".repeat(16)}`;

test("recognises an address regardless of case and whitespace", () => {
  const mixedCase = `  0x${ADDRESS.slice(2).toUpperCase()} `;
  assert.deepEqual(parseSearch(mixedCase), { text: ADDRESS, address: ADDRESS, hash: null });
});

test("recognises a transaction hash", () => {
  assert.deepEqual(parseSearch(HASH), { text: HASH, address: null, hash: HASH });
});

test("pulls the address or hash out of an Etherscan link", () => {
  assert.equal(parseSearch(`https://etherscan.io/address/${ADDRESS}#tokentxns`).address, ADDRESS);
  assert.equal(parseSearch(`https://etherscan.io/tx/${HASH}`).hash, HASH);
});

test("keeps partial input as plain text", () => {
  assert.deepEqual(parseSearch("Binance"), { text: "binance", address: null, hash: null });
  assert.equal(parseSearch(ADDRESS.slice(0, 20)).address, null);
  assert.equal(parseSearch(`${ADDRESS}ff`).address, null);
});
