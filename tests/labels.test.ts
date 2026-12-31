import assert from "node:assert/strict";
import { test } from "node:test";
import { isAddress } from "viem";
import exchanges from "../lib/exchanges.json";
import { addressName, findLabel } from "../lib/labels";
import { addressPath, translatePath } from "../lib/paths";

const BINANCE = "0x28C6c06298d514Db089934071355E5743bf21d60";

test("every label belongs to a valid lowercase address", () => {
  for (const [address, name] of Object.entries(exchanges)) {
    assert.ok(isAddress(address) && address === address.toLowerCase(), address);
    assert.ok(name.trim(), address);
  }
});

test("finds labels regardless of address case", () => {
  assert.match(findLabel(BINANCE) ?? "", /^Binance/);
  assert.equal(findLabel(null), undefined);
});

test("shortens addresses without a label", () => {
  assert.equal(addressName(`0x${"0".repeat(39)}1`), "0x000000…000001");
});

test("translates the section in the path and leaves other paths alone", () => {
  assert.equal(translatePath("/adresler/0xabc", "en"), "/addresses/0xabc");
  assert.equal(translatePath("/addresses", "tr"), addressPath("tr"));
  assert.equal(translatePath("/", "en"), "/");
});
