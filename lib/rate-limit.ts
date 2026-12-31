const WINDOW = 60_000;
const CLEANUP_THRESHOLD = 5_000;

const counters = new Map<string, { count: number; resetsAt: number }>();

// proxies append to the header, so only the last address is not up to the client
const clientIp = ({ headers }: Request) =>
  headers
    .get(process.env.CLIENT_IP_HEADER || "x-forwarded-for")
    ?.split(",")
    .at(-1)
    ?.trim() || "unknown";

export function checkRateLimit(request: Request, name: string, perMinute: number) {
  const now = Date.now();
  if (counters.size > CLEANUP_THRESHOLD) {
    for (const [key, { resetsAt }] of counters) if (resetsAt <= now) counters.delete(key);
  }

  const key = `${name}:${clientIp(request)}`;
  let counter = counters.get(key);
  if (!counter || counter.resetsAt <= now) {
    counter = { count: 0, resetsAt: now + WINDOW };
    counters.set(key, counter);
  }
  if (++counter.count <= perMinute) return null;

  return Response.json(
    { error: "too-many-requests" },
    { status: 429, headers: { "Retry-After": String(Math.ceil((counter.resetsAt - now) / 1000)) } },
  );
}
