import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_RULE, deservesAlert, describeRule, type AlertRule } from "../lib/alert-rule";
import type { Coin } from "../lib/coins";

const PRICES = { eth: 1500, usdt: 0.9998, usdc: 1, wbtc: 60_000 };
const rule = (changes: Partial<AlertRule>) => ({ ...DEFAULT_RULE, ...changes });
const movement = (amount: number, coin: Coin = "usdt", incoming = true, counterparty = "0xb") => ({
  address: "0xa",
  counterparty,
  incoming,
  coin,
  amount,
});

test("leaves out transfers below one dollar unless the rule asks for them", () => {
  assert.equal(deservesAlert(movement(0.5), undefined, PRICES), false);
  assert.equal(deservesAlert(movement(1), undefined, PRICES), true);
  assert.equal(deservesAlert(movement(0.5), rule({ min: 0 }), PRICES), true);
});

test("compares every coin in dollars", () => {
  const from300 = rule({ min: 300 });
  assert.equal(deservesAlert(movement(0.2, "eth"), from300, PRICES), true);
  assert.equal(deservesAlert(movement(0.19, "eth"), from300, PRICES), false);
  assert.equal(deservesAlert(movement(0.005, "wbtc"), from300, PRICES), true);
  assert.equal(deservesAlert(movement(299, "usdc"), from300, PRICES), false);
});

test("counts a stablecoin as one dollar even when it trades slightly lower", () => {
  assert.equal(deservesAlert(movement(300), rule({ min: 300 }), PRICES), true);
});

test("keeps to both ends of the range", () => {
  const range = rule({ min: 300, max: 1000 });
  assert.deepEqual(
    [299.99, 300, 1000, 1000.01].map((n) => deservesAlert(movement(n), range, PRICES)),
    [false, true, true, false],
  );
});

test("follows the chosen direction", () => {
  const incoming = rule({ direction: "incoming" });
  const outgoing = rule({ direction: "outgoing" });
  assert.equal(deservesAlert(movement(5, "usdt", true), incoming, PRICES), true);
  assert.equal(deservesAlert(movement(5, "usdt", false), incoming, PRICES), false);
  assert.equal(deservesAlert(movement(5, "usdt", true), outgoing, PRICES), false);
  assert.equal(deservesAlert(movement(5, "usdt", false), outgoing, PRICES), true);
  assert.equal(deservesAlert(movement(5, "usdt", true, "0xa"), outgoing, PRICES), true);
});

test("alerts when the price is unknown", () => {
  assert.equal(deservesAlert(movement(0.001, "eth"), rule({ min: 300 }), {}), true);
});

test("describes a rule only when it differs from the default", () => {
  assert.equal(describeRule(DEFAULT_RULE, "en"), "");
  assert.equal(describeRule(rule({ min: 1 }), "en"), "");
  assert.equal(describeRule(rule({ min: 0 }), "en"), "≥ $0");
  assert.equal(describeRule(rule({ direction: "incoming", min: 300 }), "tr"), "Gelen ≥ $300");
  assert.equal(describeRule(rule({ min: 300, max: 1500 }), "en"), "$300 – $1,500");
});
