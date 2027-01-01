const MAX_GAPS = 10;

// blocks that went by unseen, both ends excluded
export type Gap = { after: number; before: number; addresses: string[] };
export type Progress = { lastBlock?: number; gaps: Gap[] };

export function followBlocks<T extends Progress>(
  progress: T,
  newestFirst: number[],
  addresses: string[],
): T {
  const { lastBlock, gaps } = progress;
  const [newest] = newestFirst;
  if (newest === undefined || (lastBlock !== undefined && newest <= lastBlock)) return progress;

  let first = newest;
  while (newestFirst.includes(first - 1)) first--;
  const missed = lastBlock !== undefined && first > lastBlock + 1 && addresses.length > 0;
  return {
    ...progress,
    lastBlock: newest,
    gaps: missed
      ? [...gaps, { after: lastBlock, before: first, addresses }].slice(-MAX_GAPS)
      : gaps,
  };
}

export const closeGap = (gaps: Gap[], { after, before }: Gap, address: string) =>
  gaps
    .map((gap) =>
      gap.after === after && gap.before === before
        ? { ...gap, addresses: gap.addresses.filter((a) => a !== address) }
        : gap,
    )
    .filter((gap) => gap.addresses.length > 0);
