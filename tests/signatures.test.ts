import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeFunctionData, parseAbi } from "viem";
import { describeCall, findSignatures } from "../lib/signatures";
import { TRANSFER_TOPIC } from "../lib/tokens";

const TO = "0x28C6c06298d514Db089934071355E5743bf21d60";
const input = encodeFunctionData({
  abi: parseAbi(["function transfer(address, uint256)"]),
  args: [TO, 1_500_000n],
});

test("decodes a call and its parameters", () => {
  assert.deepEqual(describeCall(input, ["transfer(address,uint256)"]), {
    selector: "0xa9059cbb",
    signature: "transfer(address,uint256)",
    args: [
      { type: "address", value: TO },
      { type: "uint256", value: "1500000" },
    ],
  });
});

test("prefers the signature that explains the whole input", () => {
  // a real collision with transfer(address,uint256)
  const collision = "many_msg_babbage(bytes1)";
  const call = describeCall(input, [collision, "transfer(address,uint256)"]);
  assert.equal(call?.signature, "transfer(address,uint256)");
});

test("accepts bytes that an app added at the end", () => {
  const call = describeCall(`${input}c0ffee`, ["transfer(address,uint256)"]);
  assert.equal(call?.signature, "transfer(address,uint256)");
});

test("shows the selector when nothing fits", () => {
  assert.deepEqual(describeCall("0x12345678", []), {
    selector: "0x12345678",
    signature: null,
    args: [],
  });
  assert.equal(describeCall("0x", []), null);
});

test("ignores answers that do not hash to the selector and keeps the good ones", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      result: {
        function: { "0xa9059cbb": [{ name: "free_money()" }, { name: "transfer(address,uint256)" }] },
        event: { [TRANSFER_TOPIC]: [{ name: "Fake(address)" }] },
      },
    }),
  );
  const found = await findSignatures(["0xa9059cbb"], [TRANSFER_TOPIC]);
  assert.deepEqual(found.get("0xa9059cbb"), ["transfer(address,uint256)"]);
  assert.deepEqual(found.get(TRANSFER_TOPIC), []);

  await findSignatures(["0xa9059cbb"], []);
  assert.equal(fetchMock.mock.callCount(), 1);
});

test("still answers when the database cannot be reached", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  assert.deepEqual((await findSignatures(["0x095ea7b3"], [])).get("0x095ea7b3"), []);
});
