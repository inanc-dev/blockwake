import assert from "node:assert/strict";
import { test } from "node:test";
import { addKeys } from "../lib/coins";
import { getHistory } from "../lib/history";

const ADDRESS = "0x00000000000000000000000000000000000000aa";
const OTHER = "0x00000000000000000000000000000000000000bb";
const USDT = "0xdac17f958d2ee523a2206206994597c13d831ec7";

const row = (hash: string, value: string, from = OTHER, to = ADDRESS) => ({
  hash,
  timeStamp: "100",
  from,
  to,
  contractAddress: USDT,
  value,
  functionName: "transfer(address,uint256)",
});

test("reads the history of a token", async (t) => {
  let requested = new URL("http://localhost");
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    requested = new URL(url);
    return Response.json({
      result: [
        row("0x1", "1500000"),
        row("0x1", "1500000"),
        row("0x2", "0"),
        row("0x3", "2000000", ADDRESS, OTHER),
      ],
    });
  });

  const { transactions } = await getHistory({
    address: ADDRESS,
    coin: "usdt",
    page: 1,
    size: 50,
    until: 1_000,
    oldestFirst: false,
  });
  assert.equal(requested.searchParams.get("action"), "tokentx");
  assert.equal(requested.searchParams.get("contractaddress"), USDT);
  assert.deepEqual(
    transactions.map((tx) => [tx.hash, tx.direction, tx.amount, tx.counterparty]),
    [
      ["0x1", "incoming", 1.5, OTHER],
      ["0x1", "incoming", 1.5, OTHER],
      ["0x3", "outgoing", 2, OTHER],
    ],
    "the empty transfer is left out",
  );
  assert.equal(new Set(transactions.map((tx) => tx.key)).size, 3);

  const live = transactions.slice(0, 2).map(({ key: _, ...tx }) => ({ ...tx, method: null }));
  assert.deepEqual(
    addKeys(live, "usdt").map((tx) => tx.key),
    transactions.slice(0, 2).map((tx) => tx.key),
    "the live feed and the history agree on the keys",
  );
});
