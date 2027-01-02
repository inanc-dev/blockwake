import { isDollar, type Coin, type Prices } from "./coins";
import { amountMatches, rangeText, type HistoryFilter } from "./history-filter";
import { formats, translations, type Language } from "./i18n";

export const SMALLEST_ALERT = 1;

// amounts are in dollars, so one rule covers every coin
export type AlertRule = {
  direction: HistoryFilter["direction"];
  min: number | null;
  max: number | null;
};
export const DEFAULT_RULE: AlertRule = { direction: "all", min: null, max: null };

export type Movement = {
  address: string;
  counterparty: string | null;
  incoming: boolean;
  coin: Coin;
  amount: number;
};

export function deservesAlert(
  { address, counterparty, incoming, coin, amount }: Movement,
  { direction, min, max }: AlertRule = DEFAULT_RULE,
  prices: Prices,
) {
  const toItself = address === counterparty;
  if (direction !== "all" && !toItself && incoming !== (direction === "incoming")) return false;
  // 300 USDT should count as $300 even when it trades at $0.9998
  const price = isDollar(coin) ? 1 : prices[coin];
  // better an extra alert than a missed one
  if (price === undefined) return true;
  const range = { low: min ?? SMALLEST_ALERT, high: max ?? Infinity, invalid: false };
  return amountMatches(amount * price, range);
}

export function describeRule({ direction, min, max }: AlertRule, language: Language) {
  const dollars = (n: number | null) =>
    n === null ? "" : `$${n === 0 ? 0 : formats[language].rowAmount(n)}`;
  const parts = [
    direction === "all" ? "" : translations[language].directions[direction],
    rangeText(dollars(min === SMALLEST_ALERT ? null : min), dollars(max)),
  ];
  return parts.filter(Boolean).join(" ");
}
