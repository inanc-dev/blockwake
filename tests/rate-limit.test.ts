import assert from "node:assert/strict";
import { test } from "node:test";
import { checkRateLimit } from "../lib/rate-limit";

const check = (headers: Record<string, string>, name = "demo") =>
  checkRateLimit(new Request("http://localhost/", { headers }), name, 2);
const from = (ip: string) => ({ "x-forwarded-for": ip });

test("limits each client separately and recovers after a minute", (t) => {
  t.mock.timers.enable({ apis: ["Date"] });
  assert.equal(check(from("1.1.1.1")), null);
  assert.equal(check(from("1.1.1.1")), null);

  const blocked = check(from("1.1.1.1"));
  assert.equal(blocked?.status, 429);
  assert.equal(blocked?.headers.get("Retry-After"), "60");

  assert.equal(check(from("2.2.2.2")), null);
  assert.equal(check(from("1.1.1.1"), "other"), null);

  t.mock.timers.tick(60_000);
  assert.equal(check(from("1.1.1.1")), null);
});

test("ignores addresses the client adds to the request", () => {
  const spoofed = (n: number) => ({
    "x-forwarded-for": `9.9.9.${n}, 3.3.3.3`,
    "x-real-ip": `9.9.9.${n}`,
    "cf-connecting-ip": `9.9.9.${n}`,
  });
  assert.equal(check(spoofed(1)), null);
  assert.equal(check(spoofed(2)), null);
  assert.equal(check(spoofed(3))?.status, 429);
});

test("reads the header named in the settings", (t) => {
  process.env.CLIENT_IP_HEADER = "cf-connecting-ip";
  t.after(() => delete process.env.CLIENT_IP_HEADER);
  const visitor = (ip: string) => ({ "cf-connecting-ip": ip, "x-forwarded-for": "10.0.0.1" });
  for (const ip of ["4.4.4.1", "4.4.4.2", "4.4.4.3"]) assert.equal(check(visitor(ip)), null);
});
