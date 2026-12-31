import assert from "node:assert/strict";
import { test } from "node:test";
import { checkRateLimit } from "../lib/rate-limit";

const check = (ip: string, name = "demo") =>
  checkRateLimit(
    new Request("http://localhost/", { headers: { "x-forwarded-for": `${ip}, 10.0.0.1` } }),
    name,
    2,
  );

test("limits each client separately and recovers after a minute", (t) => {
  t.mock.timers.enable({ apis: ["Date"] });
  assert.equal(check("1.1.1.1"), null);
  assert.equal(check("1.1.1.1"), null);

  const blocked = check("1.1.1.1");
  assert.equal(blocked?.status, 429);
  assert.equal(blocked?.headers.get("Retry-After"), "60");

  assert.equal(check("2.2.2.2"), null);
  assert.equal(check("1.1.1.1", "other"), null);

  t.mock.timers.tick(60_000);
  assert.equal(check("1.1.1.1"), null);
});
