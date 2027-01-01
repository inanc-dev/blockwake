import assert from "node:assert/strict";
import { test } from "node:test";
import { closeGap, followBlocks, type Progress } from "../lib/gaps";

const [A, B] = ["0xa", "0xb"];
const blocks = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => to - i);
const start: Progress = { gaps: [] };

test("starts at the first blocks it sees", () => {
  assert.deepEqual(followBlocks(start, blocks(91, 100), [A]), { lastBlock: 100, gaps: [] });
});

test("follows blocks that connect to the last one", () => {
  const progress = { lastBlock: 100, gaps: [] };
  assert.deepEqual(followBlocks(progress, blocks(95, 104), [A]), { lastBlock: 104, gaps: [] });
  assert.deepEqual(followBlocks(progress, [101], [A]), { lastBlock: 101, gaps: [] });
});

test("changes nothing without a newer block", () => {
  const progress = { lastBlock: 100, gaps: [] };
  assert.equal(followBlocks(progress, blocks(81, 100), [A]), progress);
  assert.equal(followBlocks(progress, [], [A]), progress);
});

test("notices the blocks that went by while it was away", () => {
  const woken = followBlocks({ lastBlock: 100, gaps: [] }, [141, ...blocks(81, 100)], [A, B]);
  assert.deepEqual(woken, {
    lastBlock: 141,
    gaps: [{ after: 100, before: 141, addresses: [A, B] }],
  });
  assert.deepEqual(followBlocks(woken, [...blocks(141, 150), 100], [A, B]), {
    ...woken,
    lastBlock: 150,
  });
});

test("ignores gaps while nothing is watched", () => {
  assert.deepEqual(followBlocks({ lastBlock: 100, gaps: [] }, [200], []), {
    lastBlock: 200,
    gaps: [],
  });
});

test("closes a gap once every address has been asked for", () => {
  const first = { after: 1, before: 9, addresses: [A, B] };
  const second = { after: 20, before: 30, addresses: [A] };
  const rest = closeGap([first, second], first, A);
  assert.deepEqual(rest, [{ ...first, addresses: [B] }, second]);
  assert.deepEqual(closeGap(rest, rest[0], B), [second]);
});
