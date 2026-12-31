import { AsyncLocalStorage } from "node:async_hooks";
import { clientAddress } from "./rate-limit";

const WINDOW = 60_000;
// so that a few visitors cannot use up the budget of everyone else
const SHARE = 0.1;

type Budget = { used: number; byClient: Map<string, number>; resetsAt: number };

// one budget for all routes, even if they are bundled separately
const store = globalThis as typeof globalThis & { __rpcBudget?: Budget };
const visitor = new AsyncLocalStorage<string>();

// charges the RPC calls made inside `run` to the visitor behind the request
export const chargeTo = <T>(request: Request, run: () => Promise<T>) =>
  visitor.run(clientAddress(request), run);

function spend() {
  const now = Date.now();
  let budget = store.__rpcBudget;
  if (!budget || budget.resetsAt <= now) {
    budget = store.__rpcBudget = { used: 0, byClient: new Map(), resetsAt: now + WINDOW };
  }
  const limit = Number(process.env.VISITOR_RPC_PER_MINUTE) || 1_200;
  const client = visitor.getStore() ?? "unknown";
  const spent = budget.byClient.get(client) ?? 0;
  if (budget.used >= limit || spent >= Math.ceil(limit * SHARE)) return false;
  budget.used++;
  budget.byClient.set(client, spent + 1);
  return true;
}

// runs for every attempt, so retries are counted as well
export const budgetedFetch: typeof fetch = async (input, init) =>
  // viem would retry a 429, but not a 400
  spend() ? fetch(input, init) : new Response("RPC budget used up", { status: 400 });
