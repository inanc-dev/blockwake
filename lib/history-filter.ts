import { formats, type Language } from "./i18n";
import type { HistoryEntry } from "./types";

export const DIRECTIONS = ["all", "incoming", "outgoing"] as const;
export const DATE_ORDERS = ["newest", "oldest"] as const;
export const AMOUNT_ORDERS = ["desc", "asc"] as const;

export type HistoryFilter = {
  direction: (typeof DIRECTIONS)[number];
  date: (typeof DATE_ORDERS)[number];
  amountOrder: (typeof AMOUNT_ORDERS)[number] | null;
  min: string;
  max: string;
};

export type Range = Pick<HistoryFilter, "min" | "max">;

export const DEFAULT_FILTER: HistoryFilter = {
  direction: "all",
  date: "newest",
  amountOrder: null,
  min: "",
  max: "",
};

// amounts like 93.6 are not exact in floating point
const EPSILON = 1e-9;

export function parseAmount(text: string, language: Language): number | null | "invalid" {
  const m = text.trim();
  if (!m) return null;
  const separator = language === "tr" ? "." : ",";
  const grouped = new RegExp(`^[1-9]\\d{0,2}(\\${separator}\\d{3})+([.,]\\d+)?$`).test(m);
  const plain = (grouped ? m.replaceAll(separator, "") : m).replace(",", ".");
  return /^(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : "invalid";
}

export function translateFilter(
  f: HistoryFilter,
  previous: Language,
  next: Language,
): HistoryFilter {
  const convert = (text: string) => {
    const n = parseAmount(text, previous);
    return typeof n === "number" ? formats[next].ungrouped.format(n) : text;
  };
  return { ...f, min: convert(f.min), max: convert(f.max) };
}

export function parseRange(f: Range, language: Language) {
  const [a, b] = [parseAmount(f.min, language), parseAmount(f.max, language)];
  const low = typeof a === "number" ? a : 0;
  const high = typeof b === "number" ? b : Infinity;
  return { low, high, invalid: a === "invalid" || b === "invalid" || low > high };
}

export const withValidRange = (
  f: HistoryFilter,
  previous: HistoryFilter,
  language: Language,
): HistoryFilter =>
  parseRange(f, language).invalid ? { ...f, min: previous.min, max: previous.max } : f;

export const amountMatches = (eth: number, { low, high, invalid }: ReturnType<typeof parseRange>) =>
  invalid || (eth >= low - EPSILON && eth <= high + EPSILON);

export const rangeText = (min: string, max: string) =>
  min && max ? `${min} – ${max}` : min ? `≥ ${min}` : max && `≤ ${max}`;

const hasRange = (f: HistoryFilter) => f.min.trim() !== "" || f.max.trim() !== "";

export const activeCount = (f: HistoryFilter) =>
  Number(f.direction !== "all") +
  Number(f.date !== "newest") +
  Number(f.amountOrder !== null) +
  Number(hasRange(f));

export const needsScan = (f: HistoryFilter) =>
  f.direction !== "all" || f.amountOrder !== null || hasRange(f);

export const directionMatches = (tx: HistoryEntry, direction: HistoryFilter["direction"]) =>
  direction === "all" || tx.direction === direction || tx.direction === "self";

export function applyFilter(transactions: HistoryEntry[], f: HistoryFilter, language: Language) {
  if (!needsScan(f)) return transactions;
  const range = parseRange(f, language);
  const matching = transactions.filter(
    (tx) =>
      directionMatches(tx, f.direction) &&
      amountMatches(tx.amount, range) &&
      (f.amountOrder !== "asc" || tx.amount > 0),
  );
  if (!f.amountOrder) return matching;
  return matching.sort((a, b) =>
    f.amountOrder === "desc" ? b.amount - a.amount : a.amount - b.amount,
  );
}
