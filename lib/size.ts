export const WHALE = 1000;

export const sizeClass = (eth: number) => (eth >= WHALE ? 3 : eth >= 100 ? 2 : eth >= 10 ? 1 : 0);

export const ratio = (eth: number) => Math.min(1, Math.log10(1 + eth) / Math.log10(5001));
