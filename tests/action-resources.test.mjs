import test from "node:test";
import assert from "node:assert/strict";
import {
  ACTION_RESOURCE_DISPLAY_LENGTH,
  actionResourceContext
} from "../scripts/helpers/action-resources.mjs";

test("action resource values use an eight-character slot", () => {
  assert.equal(ACTION_RESOURCE_DISPLAY_LENGTH, 8);

  const short = actionResourceContext({ id: "fate", value: 3, max: 3 });
  assert.equal(short.textLength, 5);
  assert.equal(short.showIncrease, true);
  assert.equal(short.showDecrease, true);

  const medium = actionResourceContext({ id: "custom", value: 99, max: 99 });
  assert.equal(medium.textLength, 7);
  assert.equal(medium.showIncrease, true);
  assert.equal(medium.showDecrease, false);

  const full = actionResourceContext({ id: "custom", value: 100, max: 100 });
  assert.equal(full.textLength, 9);
  assert.equal(full.showIncrease, false);
  assert.equal(full.showDecrease, false);
});

test("action resource bars calculate fill percentages and limits", () => {
  const fate = actionResourceContext({ id: "fate", value: 3, max: 3 });
  assert.equal(fate.percent, 100);
  assert.equal(fate.canIncrease, false);
  assert.equal(fate.canDecrease, true);

  const half = actionResourceContext({ id: "custom", value: 4, max: 8 });
  assert.equal(half.percent, 50);
  assert.equal(half.canIncrease, true);
  assert.equal(half.canDecrease, true);

  const empty = actionResourceContext({ id: "custom", value: 0 });
  assert.equal(empty.hasMax, false);
  assert.equal(empty.percent, 0);
  assert.equal(empty.canIncrease, true);
  assert.equal(empty.canDecrease, false);
});

test("non-editable action resources hide adjustment controls", () => {
  const resource = actionResourceContext({
    id: "fate",
    value: 1,
    max: 3,
    editable: false
  });
  assert.equal(resource.showIncrease, false);
  assert.equal(resource.showDecrease, false);
  assert.equal(resource.canIncrease, false);
  assert.equal(resource.canDecrease, false);
});
