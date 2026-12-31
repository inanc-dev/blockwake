import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { padHex } from "viem";
import { ethClient, lookupClient } from "../lib/eth";
import { chargeTo } from "../lib/rpc-budget";

const LIMIT = 40; // so 4 for each visitor
process.env.VISITOR_RPC_PER_MINUTE = String(LIMIT);
const address = padHex("0x1", { size: 20 });

// every test starts in a new budget window, also after a test that moves the clock
let elapsed = 0;
function setup(t: TestContext, status = 200) {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + (elapsed += 180_000) });
  return t.mock.method(globalThis, "fetch", async (_url: unknown, init?: RequestInit) => {
    const { id } = JSON.parse(String(init?.body));
    return Response.json({ jsonrpc: "2.0", id, result: "0x1" }, { status });
  });
}
const lookup = (ip: string) =>
  chargeTo(new Request("http://localhost/", { headers: { "x-forwarded-for": ip } }), () =>
    lookupClient.getBalance({ address }),
  );

test("gives one visitor a tenth of the budget and leaves the rest to others", async (t) => {
  const { mock } = setup(t);
  for (let i = 0; i < 4; i++) await lookup("1.1.1.1");
  await assert.rejects(lookup("1.1.1.1"));
  assert.equal(mock.callCount(), 4, "a refused call is not sent or retried");
  await lookup("2.2.2.2");

  t.mock.timers.tick(60_000);
  await lookup("1.1.1.1");
});

test("stops all lookups at the limit, but not the live feed", async (t) => {
  const { mock } = setup(t);
  for (let i = 0; i < LIMIT; i++) await lookup(`3.3.3.${i}`);
  await assert.rejects(lookup("4.4.4.4"));
  assert.equal(mock.callCount(), LIMIT);
  await ethClient.getBalance({ address });
  assert.equal(mock.callCount(), LIMIT + 1);
});

test("counts retries", async (t) => {
  const { mock } = setup(t, 500);
  await assert.rejects(lookup("5.5.5.5"));
  assert.equal(mock.callCount(), 4);
  await assert.rejects(lookup("5.5.5.5"));
  assert.equal(mock.callCount(), 4, "the retries used up the share");
});
