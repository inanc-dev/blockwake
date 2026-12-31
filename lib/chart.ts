import type { Candle, PriceHistory } from "./types";

type Point = [timestamp: number, price: number];

// 5 January 1970 was a Monday, so weeks start on Monday and shorter steps on round UTC hours
const MONDAY = 4 * 24 * 60 * 60;

export const candleStart = (time: number, step: number) =>
  Math.floor((time - MONDAY) / step) * step + MONDAY;

// first open, highest high, lowest low, last close; expects candles in order of time
export function groupCandles(candles: Candle[], step: number) {
  const groups: Candle[] = [];
  for (const [time, open, high, low, close, volume] of candles) {
    const start = candleStart(time, step);
    const last = groups.at(-1);
    if (last?.[0] === start) {
      last[2] = Math.max(last[2], high);
      last[3] = Math.min(last[3], low);
      last[4] = close;
      last[5] += volume;
    } else {
      groups.push([start, open, high, low, close, volume]);
    }
  }
  return groups;
}

function withLiveCandle({ candles, candleStep }: PriceHistory, price: number, now: number) {
  const last = candles.at(-1);
  if (!last) return candles;
  const start = candleStart(now, candleStep);
  const [time, open, high, low, close, volume] = last;
  // the history can be a few minutes old, by then the next candle may have started
  if (time < start) {
    const live: Candle = [start, close, Math.max(close, price), Math.min(close, price), price, 0];
    return [...candles, live];
  }
  const live: Candle = [time, open, Math.max(high, price), Math.min(low, price), price, volume];
  return [...candles.slice(0, -1), live];
}

export function withLivePrice(history: PriceHistory, price: number, now: number): PriceHistory {
  return {
    ...history,
    points: [...history.points.filter(([time]) => time < now), [now, price]],
    candles: withLiveCandle(history, price, now),
  };
}

export const priceChange = (points: Point[], price = points.at(-1)![1]) => price / points[0][1] - 1;

// evenly spaced prices, so lines of different ranges can morph into each other
export function resample(points: Point[], count: number) {
  const [first, last] = [points[0][0], points.at(-1)![0]];
  let i = 0;
  return Array.from({ length: count }, (_, n) => {
    const time = first + ((last - first) * n) / (count - 1);
    while (i < points.length - 2 && points[i + 1][0] < time) i++;
    const [[t0, p0], [t1, p1]] = [points[i], points[i + 1] ?? points[i]];
    return t1 > t0 ? p0 + (p1 - p0) * Math.min(1, Math.max(0, (time - t0) / (t1 - t0))) : p1;
  });
}

export function sumVolumes({ points, volumes }: PriceHistory, count: number) {
  const [first, last] = [points[0][0], points.at(-1)![0]];
  const sums = new Array<number>(count).fill(0);
  for (const [time, eth] of volumes) {
    const n = Math.floor(((time - first) / (last - first)) * count);
    sums[Math.min(count - 1, Math.max(0, n))] += eth;
  }
  return sums;
}

export function priceTicks(min: number, max: number) {
  const rough = (max - min) / 3;
  if (!(rough > 0)) return [];
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  const ticks: number[] = [];
  for (let n = Math.ceil(min / step); n * step <= max; n++) ticks.push(n * step);
  return ticks;
}

export const nearestPoint = (points: Point[], time: number) =>
  points.reduce((best, p) => (Math.abs(p[0] - time) < Math.abs(best[0] - time) ? p : best));
