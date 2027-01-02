import assert from "node:assert/strict";
import { test } from "node:test";
import { addKeys } from "../lib/coins";
import { getHistory, getMissed } from "../lib/history";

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

test("reads what moved between two blocks, in all coins", async (t) => {
  const requested: URLSearchParams[] = [];
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    const query = new URL(url).searchParams;
    requested.push(query);
    return Response.json({
      result:
        query.get("action") === "txlist"
          ? [
              { ...row("0x1", "1000000000000000000"), contractAddress: "", timeStamp: "300" },
              { ...row("0x2", "1000000000000000000"), contractAddress: "", isError: "1" },
              { ...row("0x3", "0"), contractAddress: "" },
            ]
          : [
              { ...row("0x4", "2000000", ADDRESS, OTHER), timeStamp: "400" },
              row("0x5", "2000000"),
              { ...row("0x6", "9"), contractAddress: OTHER },
            ],
    });
  });

  const transfers = await getMissed(ADDRESS, 10, 20);
  assert.deepEqual(
    requested.map((q) => [q.get("action"), q.get("startblock"), q.get("endblock")]),
    [
      ["txlist", "11", "19"],
      ["tokentx", "11", "19"],
    ],
  );
  assert.deepEqual(
    transfers.map((tx) => [tx.hash, tx.coin, tx.incoming, tx.amount, tx.counterparty]),
    [
      ["0x4", "usdt", false, 2, OTHER],
      ["0x1", "eth", true, 1, OTHER],
      ["0x5", "usdt", true, 2, OTHER],
    ],
  );
});

test("does not lose a large missed transfer behind many small ones", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: string | URL) => {
    const tokens = new URL(url).searchParams.get("action") === "tokentx";
    const small = Array.from({ length: 300 }, (_, i) => ({
      ...row(`0x${i + 10}`, "5000000"),
      timeStamp: "500",
    }));
    return Response.json({
      status: "1",
      message: "OK",
      result: tokens ? [...small, row("0x1", "5000000000000")] : [],
    });
  });

  const transfers = await getMissed(ADDRESS, 30, 40);
  assert.equal(transfers.length, 301);
  assert.equal(transfers.at(-1)?.amount, 5_000_000);
});
