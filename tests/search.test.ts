import assert from "node:assert/strict";
import { test } from "node:test";
import { isMalformed, parseSearch } from "../lib/search";

const ADDRESS = "0x28c6c06298d514db089934071355e5743bf21d60";
const HASH = `0x${"ab12".repeat(16)}`;

test("recognises an address regardless of case and whitespace", () => {
  const mixedCase = `  0x${ADDRESS.slice(2).toUpperCase()} `;
  assert.deepEqual(parseSearch(mixedCase), {
    text: ADDRESS,
    address: ADDRESS,
    hash: null,
    block: null,
  });
});

test("recognises a transaction hash", () => {
  assert.deepEqual(parseSearch(HASH), { text: HASH, address: null, hash: HASH, block: null });
});

test("pulls the address or hash out of an Etherscan link", () => {
  assert.equal(parseSearch(`https://etherscan.io/address/${ADDRESS}#tokentxns`).address, ADDRESS);
  assert.equal(parseSearch(`https://etherscan.io/tx/${HASH}`).hash, HASH);
});

test("keeps partial input as plain text", () => {
  assert.deepEqual(parseSearch("Binance"), {
    text: "binance",
    address: null,
    hash: null,
    block: null,
  });
  assert.equal(parseSearch(ADDRESS.slice(0, 20)).address, null);
  assert.equal(parseSearch(`${ADDRESS}ff`).address, null);
});

test("recognises a block number with or without separators", () => {
  for (const input of ["26752349", "26.752.349", " 26,752,349 ", "#26752349"]) {
    assert.equal(parseSearch(input).block, 26752349, input);
  }
  assert.equal(parseSearch("0").block, 0);
  for (const input of ["", "26.75", "1.5", "12345678901", "26752349a"]) {
    assert.equal(parseSearch(input).block, null, input);
  }
});

test("recognises text that can never become an address or hash", () => {
  for (const text of ["0x123xyz", "0X12G", `0x${"a".repeat(65)}`]) {
    assert.equal(isMalformed(text), true, text);
  }
  for (const text of ["", "0x", "0x28c6", "binance", "20000000", ADDRESS, HASH]) {
    assert.equal(isMalformed(text), false, text);
  }
});
