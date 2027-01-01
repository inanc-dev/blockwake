import type { CSSProperties } from "react";

export const WHALE = 1000;

const sizeClass = (eth: number) => (eth >= WHALE ? 3 : eth >= 100 ? 2 : eth >= 10 ? 1 : 0);

export const fillRatio = (eth: number) => Math.min(1, Math.log10(1 + eth) / Math.log10(1 + WHALE));

export const fillStyle = (eth: number) => ({ "--ratio": fillRatio(eth) }) as CSSProperties;

export const rowSize = (eth: number) => ({
  "data-size": sizeClass(eth),
  style: fillStyle(eth),
});
