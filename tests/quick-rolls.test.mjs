import test from "node:test";
import assert from "node:assert/strict";
import { quickRollValues } from "../scripts/services/quick-rolls.mjs";

test("clear 2d6 quick rolls use YAUS face mapping", () => {
  assert.deepEqual(quickRollValues([1, 6], true), {
    dice: [0, 8],
    total: 8
  });
  assert.deepEqual(quickRollValues([2, 5], true), {
    dice: [2, 5],
    total: 7
  });
});

test("just d6 quick rolls keep raw die results", () => {
  assert.deepEqual(quickRollValues([1], false), {
    dice: [1],
    total: 1
  });
  assert.deepEqual(quickRollValues([6], false), {
    dice: [6],
    total: 6
  });
});