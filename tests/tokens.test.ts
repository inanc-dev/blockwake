import assert from "node:assert/strict";
import { test } from "node:test";
import { numberToHex, padHex, toEventSelector } from "viem";
import { ASSET_IDS, ASSETS, inEth } from "../lib/assets";
import { readTransfer, TRANSFER_TOPIC } from "../lib/tokens";

const FROM = `0x${"a".repeat(40)}` as const;
const TO = `0x${"b".repeat(40)}` as const;
const log = (address: string, value: bigint) => ({
  address,
  topics: [TRANSFER_TOPIC, padHex(FROM, { size: 32 }), padHex(TO, { size: 32 })],
  data: padHex(numberToHex(value), { size: 32 }),
});

test("every token has its own lowercase contract", () => {
  const contracts = ASSET_IDS.flatMap((id) => ASSETS[id].contract ?? []);
  assert.equal(new Set(contracts).size, ASSET_IDS.length - 1);
  for (const contract of contracts) assert.match(contract, /^0x[0-9a-f]{40}$/);
});

test("reads a transfer with the decimals of the token", () => {
  assert.equal(TRANSFER_TOPIC, toEventSelector("Transfer(address,address,uint256)"));
  assert.deepEqual(readTransfer(log(ASSETS.usdt.contract, 1_500_000n)), {
    asset: "usdt",
    from: FROM,
    to: TO,
    amount: 1.5,
  });
  const wbtc = log(ASSETS.wbtc.contract.toUpperCase().replace("X", "x"), 25_000_000n);
  assert.equal(readTransfer(wbtc)?.amount, 0.25);
});

test("skips empty transfers, unknown tokens and other events", () => {
  assert.equal(readTransfer(log(ASSETS.usdt.contract, 0n)), null);
  assert.equal(readTransfer(log(FROM, 1n)), null);
  const approval = { ...log(ASSETS.usdt.contract, 1n), topics: [padHex("0x1", { size: 32 })] };
  assert.equal(readTransfer(approval), null);
});

test("compares sizes through the price", () => {
  assert.equal(inEth(3, "eth", {}), 3);
  assert.equal(inEth(4_000, "usdt", { usdt: 1, eth: 2_000 }), 2);
  assert.equal(inEth(4_000, "usdt", { eth: 2_000 }), null);
});
