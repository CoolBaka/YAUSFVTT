import test from "node:test";
import assert from "node:assert/strict";
import {
  adjacentBattlefieldField,
  distanceBandBetweenZones,
  distanceBandForGap
} from "../scripts/rules/battlefield.mjs";
import {
  defaultBattlefieldState,
  normalizeBattlefieldState
} from "../scripts/helpers/battlefield.mjs";

test("battlefield gaps map to CQB, Close, Normal, and Far", () => {
  assert.equal(distanceBandForGap(0), "cqb");
  assert.equal(distanceBandForGap(1), "close");
  assert.equal(distanceBandForGap(2), "normal");
  assert.equal(distanceBandForGap(3), "far");
  assert.equal(distanceBandForGap(9), "far");
});

test("same battlefield field is CQB and adjacent fields are Close", () => {
  assert.equal(distanceBandBetweenZones("cqb", "cqb"), "cqb");
  assert.equal(distanceBandBetweenZones("cqb", "close"), "close");
  assert.equal(distanceBandBetweenZones("close", "far"), "normal");
  assert.equal(distanceBandBetweenZones("cqb", "far"), "far");
});

test("Not in Battle never produces an automatic distance", () => {
  assert.equal(distanceBandBetweenZones("notInBattle", "cqb"), null);
  assert.equal(distanceBandBetweenZones("cqb", "notInBattle"), null);
});

test("adjacent battlefield fields follow the displayed order", () => {
  assert.equal(adjacentBattlefieldField("notInBattle", "left"), null);
  assert.equal(adjacentBattlefieldField("notInBattle", "right"), "cqb");
  assert.equal(adjacentBattlefieldField("cqb", "left"), "notInBattle");
  assert.equal(adjacentBattlefieldField("cqb", "right"), "close");
  assert.equal(adjacentBattlefieldField("far", "left"), "normal");
  assert.equal(adjacentBattlefieldField("far", "right"), null);
});

test("battlefield state tracks Combat ownership", () => {
  assert.equal(defaultBattlefieldState().combatCreated, false);
  assert.equal(
    normalizeBattlefieldState({ combatId: "combat-id", combatCreated: true }).combatCreated,
    true
  );
  assert.equal(
    normalizeBattlefieldState({ combatId: "combat-id" }).combatCreated,
    false
  );
});

test("battlefield state normalizes pinned canvas positions", () => {
  const state = normalizeBattlefieldState({
    pinned: true,
    canvasPosition: { x: 120, y: 80 }
  });
  assert.equal(state.pinned, true);
  assert.deepEqual(state.canvasPosition, { x: 120, y: 80 });
  assert.equal(defaultBattlefieldState().pinned, false);
  assert.equal(defaultBattlefieldState().canvasPosition, null);
});
