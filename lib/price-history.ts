import { createCache } from "./cache";
import type { ChartCoin, PriceHistory, PriceRange } from "./types";

const PRODUCTS = "https://api.exchange.coinbase.com/products";
// Coinbase no longer trades WBTC, its price follows BTC
const MARKETS: Record<ChartCoin, string> = { eth: "ETH-USD", wbtc: "BTC-USD" };
// one request returns at most 300 candles, both ends included
const MAX_STEPS = 299;
const DAY = 24 * 60 * 60;

const RANGES: Record<PriceRange, { length: number; step: number }> = {
  day: { length: DAY, step: 5 * 60 },
  week: { length: 7 * DAY, step: 60 * 60 },
  month: { length: 30 * DAY, step: 6 * 60 * 60 },
  year: { length: 365 * DAY, step: DAY },
};

type Candle = [
  time: number,
  low: number,
  high: number,
  open: number,
  close: number,
  volume: number,
];

const cached = createCache<PriceHistory>(2 * 60_000);

export const isPriceRange = (value: string): value is PriceRange => Object.hasOwn(RANGES, value);

export const isChartCoin = (value: string): value is ChartCoin => Object.hasOwn(MARKETS, value);

export const getPriceHistory = (coin: ChartCoin, range: PriceRange) =>
  cached(`${coin}-${range}`, () => load(coin, range));

async function fetchCandles(
  coin: ChartCoin,
  start: number,
  end: number,
  step: number,
): Promise<Candle[]> {
  const url = `${PRODUCTS}/${MARKETS[coin]}/candles?granularity=${step}&start=${start}&end=${end}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(8_000), cache: "no-store" });
  if (!response.ok) throw new Error(`Coinbase ${response.status}`);
  return response.json();
}

async function load(coin: ChartCoin, range: PriceRange): Promise<PriceHistory> {
  const { length, step } = RANGES[range];
  const now = Math.floor(Date.now() / 1000);
  const requests: Promise<Candle[]>[] = [];
  for (let end = now; end > now - length; end -= MAX_STEPS * step) {
    const start = Math.max(now - length, end - MAX_STEPS * step);
    requests.push(fetchCandles(coin, start, end, step));
  }

  const byTime = new Map((await Promise.all(requests)).flat().map((c) => [c[0], c]));
  const candles = [...byTime.values()].sort((a, b) => a[0] - b[0]);
  if (!candles.length) throw new Error("Coinbase returned no candles");
  return {
    points: [
      [candles[0][0], candles[0][3]],
      ...candles.map((c): [number, number] => [Math.min(c[0] + step, now), c[4]]),
    ],
    volumes: candles.map((c) => [c[0], c[5]]),
  };
}
