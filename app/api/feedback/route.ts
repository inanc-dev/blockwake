import { discordMessage, readFeedback } from "@/lib/feedback";
import { clientAddress, createRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const MAX_BODY = 10_000;
const PER_VISITOR = 5;
const FOR_EVERYONE = 60;

const checkHourly = createRateLimit(60 * 60_000);

const refuse = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const webhook = process.env.FEEDBACK_WEBHOOK_URL;
  if (!webhook) return refuse("not-configured", 404);

  // other sites cannot send JSON here without asking first
  const isJson = request.headers.get("content-type")?.startsWith("application/json");
  const length = Number(request.headers.get("content-length"));
  if (!isJson || !length || length > MAX_BODY) return refuse("invalid-request", 400);

  const feedback = readFeedback(await request.json().catch(() => null));
  if (!feedback) return refuse("invalid-request", 400);

  const limited =
    checkHourly(`visitor:${clientAddress(request)}`, PER_VISITOR) ??
    checkHourly("everyone", FOR_EVERYONE);
  if (limited) return limited;

  const status = await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(discordMessage(feedback)),
    signal: AbortSignal.timeout(8_000),
  }).then(
    (response) => response.status,
    () => 0,
  );
  if (status >= 200 && status < 300) return new Response(null, { status: 204 });

  // the error itself could contain the webhook address, which is a secret
  console.error("Could not forward feedback, status:", status);
  return refuse("source", 502);
}
