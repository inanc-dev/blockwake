import assert from "node:assert/strict";
import { test } from "node:test";
import {
  candleStart,
  groupCandles,
  nearestPoint,
  priceChange,
  priceTicks,
  resample,
  sumVolumes,
  withLivePrice,
} from "../lib/chart";
import type { Candle, PriceHistory } from "../lib/types";

const history: PriceHistory = {
  points: [
    [0, 100],
    [50, 120],
    [100, 110],
  ],
  volumes: [
    [0, 5],
    [40, 7],
    [90, 3],
  ],
  candles: [
    [0, 100, 125, 95, 120, 12],
    [60, 120, 122, 108, 110, 3],
  ],
  candleStep: 60,
};

test("measures the change from the start of the range", () => {
  assert.ok(Math.abs(priceChange(history.points) - 0.1) < 1e-9);
  assert.ok(Math.abs(priceChange(history.points, 50) + 0.5) < 1e-9);
});

test("ends at the live price", () => {
  const live = withLivePrice(history, 150, 100);
  assert.deepEqual(live.points.at(-1), [100, 150]);
  assert.equal(live.points.length, 3);
});

test("spreads prices evenly over time", () => {
  assert.deepEqual(resample(history.points, 5), [100, 110, 120, 115, 110]);
  assert.deepEqual(resample([[0, 7]], 3), [7, 7, 7]);
});

test("adds up volume without losing any", () => {
  assert.deepEqual(sumVolumes(history, 2), [12, 3]);
});

test("picks round prices for the scale", () => {
  assert.deepEqual(priceTicks(1554, 1654), [1600, 1650]);
  assert.deepEqual(priceTicks(1300, 3400), [2000, 3000]);
  assert.deepEqual(priceTicks(5, 5), []);
});

test("finds the point closest to the pointer", () => {
  assert.equal(nearestPoint(history.points, 20)[0], 0);
  assert.equal(nearestPoint(history.points, 60)[0], 50);
  assert.equal(nearestPoint(history.points, 500)[0], 100);
});

test("groups candles without losing an extreme or any volume", () => {
  const candles: Candle[] = [
    [600, 10, 14, 9, 12, 1],
    [900, 12, 13, 7, 8, 2],
    [1500, 8, 20, 8, 19, 4],
    [1800, 19, 21, 18, 20, 8],
  ];
  assert.deepEqual(groupCandles(candles, 1800), [
    [0, 10, 20, 7, 19, 7],
    [1800, 19, 21, 18, 20, 8],
  ]);
  assert.deepEqual(candles[0], [600, 10, 14, 9, 12, 1]);
});

test("leaves a gap where nothing was traded", () => {
  const candles: Candle[] = [
    [0, 1, 1, 1, 1, 1],
    [7200, 2, 2, 2, 2, 1],
  ];
  assert.deepEqual(
    groupCandles(candles, 1800).map((c) => c[0]),
    [0, 7200],
  );
});

test("starts candles on round UTC times and weeks on Monday", () => {
  const time = Date.UTC(2026, 11, 31, 22, 47) / 1000;
  const start = (hours: number) =>
    new Date(candleStart(time, hours * 3600) * 1000).toISOString().slice(0, 16);
  assert.equal(start(0.5), "2026-12-31T22:30");
  assert.equal(start(4), "2026-12-31T20:00");
  assert.equal(start(12), "2026-12-31T12:00");
  assert.equal(start(7 * 24), "2026-12-28T00:00");
});

test("moves the last candle with the live price", () => {
  const last = (price: number) => withLivePrice(history, price, 100).candles.at(-1);
  assert.deepEqual(last(115), [60, 120, 122, 108, 115, 3]);
  assert.deepEqual(last(130), [60, 120, 130, 108, 130, 3]);
  assert.deepEqual(last(90), [60, 120, 122, 90, 90, 3]);
  assert.deepEqual(history.candles.at(-1), [60, 120, 122, 108, 110, 3]);
});

test("opens a new candle at the last close once its time comes", () => {
  const { candles } = withLivePrice(history, 105, 130);
  assert.equal(candles.length, 3);
  assert.deepEqual(candles.at(-1), [120, 110, 110, 105, 105, 0]);
});
