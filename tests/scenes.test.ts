import assert from "node:assert/strict";
import { test } from "node:test";
import { SCENE_NAMES } from "../lib/scene-names";
import { drawScene } from "../lib/scenes";
import { SOLIDS, stone } from "../lib/solids";

const ADDRESSES = ["0", "f", "1b9", "6fe39"].map((digits) => `0x${digits.repeat(40).slice(0, 40)}`);

test("draws every solid inside its own frame", () => {
  for (const { facets, viewBox } of [...Object.values(SOLIDS), ...ADDRESSES.map(stone)]) {
    const [left, top, width, height] = viewBox.split(" ").map(Number);
    assert.ok(facets.length > 10);
    for (const { points, light, shine } of facets) {
      assert.ok(light >= 0 && light <= 100 && shine >= 0 && shine <= 100);
      for (const point of points.split(" ")) {
        const [x, y] = point.split(",").map(Number);
        assert.ok(x >= left && x <= left + width, point);
        assert.ok(y >= top && y <= top + height, point);
      }
    }
  }
});

test("draws the same scene every time and keeps it small", () => {
  for (const name of SCENE_NAMES) {
    const scene = drawScene(name);
    assert.equal(scene, drawScene(name));
    assert.doesNotMatch(scene, /NaN|undefined/);
    assert.ok(scene.length < 120_000, `${name}: ${scene.length}`);
  }
});

test("gives every address its own stone", () => {
  const drawn = ADDRESSES.map((address) => JSON.stringify(stone(address)));
  assert.equal(new Set(drawn).size, ADDRESSES.length);
  assert.equal(drawn[3], JSON.stringify(stone(ADDRESSES[3])));
});
