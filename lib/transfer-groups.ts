import { transfersOf, type Coin, type Transfer } from "./coins";
import type { Block } from "./types";

export type TransferGroup = { block: Block; count: number; transfers: Transfer[] };

export const groupByBlock = (
  blocks: Block[],
  coin: Coin,
  matches: (transfer: Transfer) => boolean,
): TransferGroup[] =>
  blocks
    .map((block) => {
      const transfers = transfersOf(block, coin).filter(matches);
      transfers.sort((a, b) => b.amount - a.amount);
      return { block, count: transfers.length, transfers };
    })
    .filter(({ count }) => count > 0);

export function firstRows(groups: TransferGroup[], perBlock: number, limit: number) {
  const shown: TransferGroup[] = [];
  let left = limit;
  for (const group of groups) {
    if (left <= 0) break;
    const transfers = group.transfers.slice(0, Math.min(perBlock, left));
    shown.push({ ...group, transfers });
    left -= transfers.length;
  }
  const rest = groups[shown.length - 1];
  const cutShort =
    rest && shown[shown.length - 1].transfers.length < Math.min(perBlock, rest.count);
  return { shown, hasMore: shown.length < groups.length || Boolean(cutShort) };
}

export function groupByDay<T extends { timestamp: number | null }>(
  entries: T[],
  dayOf: (timestamp: number) => string,
) {
  const days: { day: string | null; entries: T[] }[] = [];
  for (const entry of entries) {
    const day = entry.timestamp === null ? null : dayOf(entry.timestamp);
    const last = days.at(-1);
    if (last && last.day === day) last.entries.push(entry);
    else days.push({ day, entries: [entry] });
  }
  return days;
}
