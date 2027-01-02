const MAX_COUNTERS = 20_000;
const MAX_ADDRESS_LENGTH = 45;

// one IPv6 visitor usually controls a whole /64, so count that as one client
function network(ip: string) {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head, tail] = ip.split("::");
  const start = head ? head.split(":") : [];
  const end = tail ? tail.split(":") : [];
  const zeros = tail === undefined ? 0 : Math.max(0, 8 - start.length - end.length);
  return [...start, ...Array<string>(zeros).fill("0"), ...end]
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, "").toLowerCase())
    .join(":");
}

// proxies append to the header, so only the last address is not up to the client
export function clientAddress({ headers }: Request) {
  const ip = headers
    .get(process.env.CLIENT_IP_HEADER || "x-forwarded-for")
    ?.split(",")
    .at(-1)
    ?.trim()
    .slice(0, MAX_ADDRESS_LENGTH);
  return ip ? network(ip) : "unknown";
}

export function createRateLimit(window: number) {
  // ordered by reset time, because every window is equally long
  const counters = new Map<string, { count: number; resetsAt: number }>();

  const removeOld = (now: number) => {
    for (const [key, { resetsAt }] of counters) {
      if (resetsAt > now && counters.size < MAX_COUNTERS) return;
      counters.delete(key);
    }
  };

  return (key: string, limit: number) => {
    const now = Date.now();
    let counter = counters.get(key);
    if (!counter || counter.resetsAt <= now) {
      removeOld(now);
      counter = { count: 0, resetsAt: now + window };
      counters.set(key, counter);
    }
    if (++counter.count <= limit) return null;

    return Response.json(
      { error: "too-many-requests" },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil((counter.resetsAt - now) / 1000)) },
      },
    );
  };
}

const checkMinute = createRateLimit(60_000);

export const checkRateLimit = (request: Request, name: string, perMinute: number) =>
  checkMinute(`${name}:${clientAddress(request)}`, perMinute);
