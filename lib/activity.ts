import { deservesAlert, type AlertRule, type Movement } from "./alert-rule";
import type { Prices } from "./coins";

const KEPT = 100;
const ALWAYS_KEPT = 20;

type Entry = Movement & { timestamp: number };

// each address has its own share, where small transfers make room for those that match its rule
export function trimActivity<T extends Entry>(
  activity: T[],
  watchlist: { address: string; rule?: AlertRule }[],
  prices: Prices,
): T[] {
  const newestFirst = [...activity].sort((a, b) => b.timestamp - a.timestamp);
  const kept = new Set(
    watchlist.flatMap(({ address, rule }) => {
      const own = newestFirst.filter((item) => item.address === address);
      const older = own.slice(ALWAYS_KEPT);
      const matching = older.filter((item) => deservesAlert(item, rule, prices));
      const rest = older.filter((item) => !deservesAlert(item, rule, prices));
      return [...own.slice(0, ALWAYS_KEPT), ...matching, ...rest].slice(0, KEPT);
    }),
  );
  return newestFirst.filter((item) => kept.has(item));
}
