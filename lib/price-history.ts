import { ASSETS, type AssetId } from "./assets";
import { createCache } from "./cache";
import { groupCandles } from "./chart";
import type { Candle, PriceHistory, PriceRange } from "./types";

const PRODUCTS = "https://api.exchange.coinbase.com/products";
// one request returns at most 300 candles, both ends included
const MAX_STEPS = 299;
const HOUR = 60 * 60;
const DAY = 24 * HOUR;

// candleStep has to be a multiple of step, or the groups would not add up
const RANGES: Record<PriceRange, { length: number; step: number; candleStep: number }> = {
  day: { length: DAY, step: 5 * 60, candleStep: HOUR / 2 },
  week: { length: 7 * DAY, step: HOUR, candleStep: 4 * HOUR },
  month: { length: 30 * DAY, step: 6 * HOUR, candleStep: 12 * HOUR },
  year: { length: 365 * DAY, step: DAY, candleStep: 7 * DAY },
};

type CoinbaseCandle = [
  time: number,
  low: number,
  high: number,
  open: number,
  close: number,
  volume: number,
];

const cached = createCache<PriceHistory>(2 * 60_000);

export const isPriceRange = (value: string): value is PriceRange => Object.hasOwn(RANGES, value);

export function getPriceHistory(asset: AssetId, range: PriceRange) {
  const { market } = ASSETS[asset];
  return cached(`${market}:${range}`, () => load(market, range));
}

async function fetchCandles(
  market: string,
  start: number,
  end: number,
  step: number,
): Promise<Candle[]> {
  const url = `${PRODUCTS}/${market}-USD/candles?granularity=${step}&start=${start}&end=${end}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(8_000), cache: "no-store" });
  if (!response.ok) throw new Error(`Coinbase ${response.status}`);
  const candles: CoinbaseCandle[] = await response.json();
  return candles.map(([time, low, high, open, close, volume]) => [
    time,
    open,
    high,
    low,
    close,
    volume,
  ]);
}

async function load(market: string, range: PriceRange): Promise<PriceHistory> {
  const { length, step, candleStep } = RANGES[range];
  const now = Math.floor(Date.now() / 1000);
  const requests: Promise<Candle[]>[] = [];
  for (let end = now; end > now - length; end -= MAX_STEPS * step) {
    const start = Math.max(now - length, end - MAX_STEPS * step);
    requests.push(fetchCandles(market, start, end, step));
  }

  const byTime = new Map((await Promise.all(requests)).flat().map((c) => [c[0], c]));
  const candles = [...byTime.values()].sort((a, b) => a[0] - b[0]);
  if (!candles.length) throw new Error("Coinbase returned no candles");
  return {
    points: [
      [candles[0][0], candles[0][1]],
      ...candles.map((c): [number, number] => [Math.min(c[0] + step, now), c[4]]),
    ],
    volumes: candles.map((c) => [c[0], c[5]]),
    candles: groupCandles(candles, candleStep),
    candleStep,
  };
}
