import assert from "node:assert/strict";
import { test } from "node:test";
import {
  activeCount,
  amountMatches,
  applyFilter,
  DEFAULT_FILTER,
  parseAmount,
  parseRange,
  translateFilter,
  withValidRange,
  type HistoryFilter,
} from "../lib/history-filter";
import type { HistoryEntry } from "../lib/types";

const entry = (
  amount: number,
  direction: HistoryEntry["direction"] = "incoming",
): HistoryEntry => ({
  key: `0x${amount}`,
  hash: `0x${amount}`,
  direction,
  counterparty: null,
  createsContract: false,
  amount,
  method: null,
  failed: false,
  timestamp: 0,
});
const filter = (changes: Partial<HistoryFilter>) => ({ ...DEFAULT_FILTER, ...changes });
const apply = (entries: HistoryEntry[], changes: Partial<HistoryFilter>) =>
  applyFilter(entries, filter(changes), "en").map((e) => e.amount);

test("reads thousands separators according to the language", () => {
  assert.equal(parseAmount("1.000", "tr"), 1000);
  assert.equal(parseAmount("1,000", "en"), 1000);
  assert.equal(parseAmount("1.234,5", "tr"), 1234.5);
  assert.equal(parseAmount("1,234.5", "en"), 1234.5);
});

test("accepts either decimal mark when there is no grouping", () => {
  assert.equal(parseAmount("0,5", "en"), 0.5);
  assert.equal(parseAmount("0.5", "tr"), 0.5);
  assert.equal(parseAmount(".5", "en"), 0.5);
});

test("tells empty input apart from invalid input", () => {
  assert.equal(parseAmount("  ", "en"), null);
  assert.equal(parseAmount("abc", "en"), "invalid");
  assert.equal(parseAmount("1.2.3", "en"), "invalid");
});

test("keeps the value of the range when the language changes", () => {
  const translated = translateFilter(filter({ min: "1.000", max: "2.500,5" }), "tr", "en");
  assert.equal(parseAmount(translated.min, "en"), 1000);
  assert.equal(parseAmount(translated.max, "en"), 2500.5);
});

test("flags a minimum above the maximum", () => {
  assert.equal(parseRange(filter({ min: "5", max: "2" }), "en").invalid, true);
  assert.equal(parseRange(filter({ min: "2", max: "5" }), "en").invalid, false);
});

test("keeps the last valid range while the new one is invalid", () => {
  const previous = filter({ min: "100" });
  const reversed = filter({ min: "10000", max: "50", amountOrder: "desc" });
  assert.deepEqual(
    withValidRange(reversed, previous, "en"),
    filter({ min: "100", amountOrder: "desc" }),
  );
  assert.equal(activeCount(withValidRange(filter({ min: "." }), DEFAULT_FILTER, "en")), 0);
  const corrected = filter({ min: "10", max: "50" });
  assert.equal(withValidRange(corrected, previous, "en"), corrected);
});

test("matches the exact amount despite rounding errors", () => {
  const range = parseRange(filter({ min: "0.3", max: "0.3" }), "en");
  assert.equal(amountMatches(0.1 + 0.2, range), true);
  assert.equal(amountMatches(0.31, range), false);
});

test("filters by direction and keeps transfers to self", () => {
  const entries = [entry(1), entry(2, "outgoing"), entry(3, "self")];
  assert.deepEqual(apply(entries, { direction: "outgoing" }), [2, 3]);
});

test("sorts by amount and hides zero transfers when ascending", () => {
  const entries = [entry(2), entry(0), entry(5), entry(1)];
  assert.deepEqual(apply(entries, { amountOrder: "desc" }), [5, 2, 1, 0]);
  assert.deepEqual(apply(entries, { amountOrder: "asc" }), [1, 2, 5]);
});

test("counts a range as one active filter", () => {
  assert.equal(activeCount(DEFAULT_FILTER), 0);
  assert.equal(activeCount(filter({ min: "1", max: "2", date: "oldest" })), 2);
});
