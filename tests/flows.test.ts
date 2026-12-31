import assert from "node:assert/strict";
import { test } from "node:test";
import exchanges from "../lib/exchanges.json";
import { blockFlows, FlowLedger } from "../lib/flows";
import { exchangeOf } from "../lib/labels";
import type { Block, Transfer } from "../lib/types";

const wallet = (label: string) =>
  Object.entries(exchanges).find(([, name]) => name === label)![0];
const BINANCE = wallet("Binance 14");
const BINANCE_2 = wallet("Binance 2");
const COINBASE = wallet("Coinbase 10");
const USER = `0x${"1".repeat(40)}`;

const transfer = (from: string, to: string | null, amount: number): Transfer => ({
  hash: "0x",
  from,
  to,
  amount,
  index: 0,
});
const block = (number: number, timestamp: number, ...eth: Transfer[]): Block => ({
  number,
  hash: "0x",
  parentHash: "0x",
  timestamp,
  transactionCount: eth.length,
  baseFeeGwei: 0,
  transfers: { eth },
});

test("groups the wallets of an exchange", () => {
  assert.equal(exchangeOf(BINANCE), "Binance");
  assert.equal(exchangeOf(wallet("Crypto.com 2")), "Crypto.com");
  assert.equal(exchangeOf(USER), undefined);
  assert.equal(new Set(Object.keys(exchanges).map(exchangeOf)).size, 19);
});

test("counts deposits and withdrawals, but not moves within an exchange", () => {
  const flows = blockFlows(
    block(
      1,
      0,
      transfer(USER, BINANCE, 5),
      transfer(BINANCE_2, USER, 2),
      transfer(BINANCE, BINANCE_2, 1000),
      transfer(USER, USER, 7),
      transfer(BINANCE, null, 1),
    ),
  );
  assert.deepEqual(flows, {
    eth: [{ exchange: "Binance", in: 5, out: 3, inCount: 1, outCount: 2 }],
  });
});

test("cancels out transfers between exchanges", () => {
  const { eth = [] } = blockFlows(block(1, 0, transfer(BINANCE, COINBASE, 4)));
  assert.equal(
    eth.reduce((n, flow) => n + flow.in - flow.out, 0),
    0,
  );
  assert.equal(eth.length, 2);
});

test("keeps one day and tells the last hour apart", () => {
  const day = 86_400;
  const ledger = new FlowLedger();
  ledger.add(block(1, 1_000, transfer(USER, BINANCE, 1)));
  ledger.add(block(2, day, transfer(USER, BINANCE, 2)));
  ledger.add(block(3, day + 500, transfer(USER, COINBASE, 4)));
  assert.equal(ledger.summary("eth", day + 600).day.blocks, 3);

  ledger.add(block(4, day + 5_000, transfer(USER, BINANCE, 8)));
  const { hour, day: whole } = ledger.summary("eth", day + 5_000);
  assert.deepEqual([hour.blocks, whole.blocks], [1, 3]);
  assert.deepEqual(
    whole.exchanges.map((flow) => [flow.exchange, flow.in]),
    [
      ["Binance", 10],
      ["Coinbase", 4],
    ],
  );
  assert.deepEqual(ledger.summary("usdt", day + 5_000).day, { blocks: 3, exchanges: [] });
});

test("replaces a block after a reorg instead of adding it twice", () => {
  const ledger = new FlowLedger();
  ledger.add(block(1, 100, transfer(USER, BINANCE, 1)));
  ledger.add(block(1, 101, transfer(USER, BINANCE, 3)));
  const { blocks, exchanges: found } = ledger.summary("eth", 200).hour;
  assert.deepEqual([blocks, found[0].in], [1, 3]);
});
