import assert from "node:assert/strict";
import { test } from "node:test";
import {
  nearestPoint,
  priceChange,
  priceTicks,
  resample,
  sumVolumes,
  withLivePrice,
} from "../lib/chart";
import type { PriceHistory } from "../lib/types";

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
