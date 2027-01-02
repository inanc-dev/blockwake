import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { POST } from "../app/api/feedback/route";
import { discordMessage, MAX_MESSAGE, readFeedback } from "../lib/feedback";

const WEBHOOK = "https://discord.test/api/webhooks/1/secret";

const post = (body: string, ip: string, type = "application/json") =>
  POST(
    new Request("http://localhost/api/feedback", {
      method: "POST",
      headers: {
        "content-type": type,
        "content-length": String(Buffer.byteLength(body)),
        "x-forwarded-for": ip,
      },
      body,
    }),
  );

function setUp(t: TestContext, answer: () => Response | Promise<Response>) {
  process.env.FEEDBACK_WEBHOOK_URL = WEBHOOK;
  t.after(() => delete process.env.FEEDBACK_WEBHOOK_URL);
  return t.mock.method(globalThis, "fetch", async () => answer());
}

test("accepts only a message of a reasonable length", () => {
  assert.deepEqual(readFeedback({ message: " hi " }), { message: "hi", contact: "" });
  for (const input of [
    null,
    "hi",
    {},
    { message: "  " },
    { message: 5 },
    { message: "a", contact: {} },
  ]) {
    assert.equal(readFeedback(input), null);
  }
  assert.ok(readFeedback({ message: "a".repeat(MAX_MESSAGE) }));
  assert.equal(readFeedback({ message: "a".repeat(MAX_MESSAGE + 1) }), null);
});

test("mentions nobody and shows where links go", () => {
  const sent = discordMessage({
    message: "@everyone [prize](https://a.test) \\[x](y)",
    contact: "",
  });
  assert.deepEqual(sent.allowed_mentions, { parse: [] });
  assert.equal(sent.embeds[0].description, "@everyone \\[prize](https://a.test) \\\\\\[x](y)");
});

test("forwards feedback to the webhook", async (t) => {
  const fetched = setUp(t, () => new Response(null, { status: 204 }));
  const response = await post(JSON.stringify({ message: "hi", contact: "a@b.test" }), "1.0.0.1");
  assert.equal(response.status, 204);
  const [url, init] = fetched.mock.calls[0].arguments as unknown as [string, RequestInit];
  assert.equal(url, WEBHOOK);
  const [embed] = JSON.parse(String(init.body)).embeds;
  assert.equal(embed.description, "hi");
  assert.equal(embed.fields[0].value, "a@b.test");
});

test("refuses other content types, large bodies and broken JSON", async (t) => {
  const fetched = setUp(t, () => new Response(null, { status: 204 }));
  const message = JSON.stringify({ message: "hi" });
  assert.equal((await post(message, "1.0.0.2", "text/plain")).status, 400);
  assert.equal(
    (await post(JSON.stringify({ message: "a".repeat(20_000) }), "1.0.0.2")).status,
    400,
  );
  assert.equal((await post("{", "1.0.0.2")).status, 400);
  assert.equal(fetched.mock.callCount(), 0);
});

test("limits each visitor to five messages an hour", async (t) => {
  setUp(t, () => new Response(null, { status: 204 }));
  const send = async (ip: string) => (await post(JSON.stringify({ message: "hi" }), ip)).status;
  for (let i = 0; i < 5; i++) assert.equal(await send("1.0.0.3"), 204);
  assert.equal(await send("1.0.0.3"), 429);
  assert.equal(await send("1.0.0.4"), 204);
});

test("reports a failure without revealing the webhook", async (t) => {
  const logged = t.mock.method(console, "error", () => {});
  setUp(t, () => Promise.reject(new Error(`no answer from ${WEBHOOK}`)));
  const response = await post(JSON.stringify({ message: "hi" }), "1.0.0.5");
  assert.equal(response.status, 502);
  const visible = (await response.text()) + JSON.stringify(logged.mock.calls[0].arguments);
  assert.doesNotMatch(visible, /secret/);
});

test("is off without a webhook", async () => {
  assert.equal((await post(JSON.stringify({ message: "hi" }), "1.0.0.6")).status, 404);
});
