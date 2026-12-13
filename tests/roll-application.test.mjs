import test from "node:test";
import assert from "node:assert/strict";
import {
  baseAttackTotal,
  groupAttackTargets,
  mergeAppliedChange,
  revertedValue,
  targetAttackTotal
} from "../scripts/helpers/roll-application.mjs";

test("applied changes merge repeated writes to one actual before/after pair", () => {
  const changes = [];
  mergeAppliedChange(changes, {
    uuid: "Actor.a",
    kind: "health",
    before: 10,
    after: 7
  });
  mergeAppliedChange(changes, {
    uuid: "Actor.a",
    kind: "health",
    before: 7,
    after: 5
  });
  mergeAppliedChange(changes, {
    uuid: "Actor.b",
    kind: "stress",
    before: 3,
    after: 1
  });
  assert.deepEqual(changes, [
    { uuid: "Actor.a", kind: "health", before: 10, after: 5 },
    { uuid: "Actor.b", kind: "stress", before: 3, after: 1 }
  ]);
});

test("rollback of repeated applications restores the original value", () => {
  const changes = [];
  mergeAppliedChange(changes, {
    uuid: "Actor.a",
    kind: "health",
    before: 10,
    after: 6
  });
  mergeAppliedChange(changes, {
    uuid: "Actor.a",
    kind: "health",
    before: 6,
    after: 3
  });
  assert.equal(changes.length, 1);
  assert.equal(revertedValue(changes[0], 3, { max: 10, clampMax: true }), 10);
});

test("rollback restores actual overkill, not the theoretical damage", () => {
  const change = { before: 3, after: 0 };
  assert.equal(revertedValue(change, 0), 3);
  assert.equal(revertedValue(change, 5), 8);
});

test("rollback clamps health and resources at zero and their maximum", () => {
  assert.equal(revertedValue({ before: 1, after: 0 }, 0, { max: 10, clampMax: true }), 1);
  assert.equal(revertedValue({ before: 10, after: 4 }, 10, { max: 10, clampMax: true }), 10);
  assert.equal(revertedValue({ before: 10, after: 4 }, 12, { max: 10, clampMax: true }), 12);
  assert.equal(revertedValue({ before: 5, after: 9 }, 2, { max: 10, clampMax: true }), 0);
  assert.equal(revertedValue({ before: 0, after: 4 }, 1), 0);
  assert.equal(revertedValue({ before: 3, after: 5 }, 10, { max: 10, clampMax: true }), 8);
});

test("multi-range attacks share one base result with per-target totals", () => {
  const resolved = { total: 18, rangeModifier: 2 };
  assert.equal(baseAttackTotal(resolved), 16);
  assert.equal(targetAttackTotal(resolved, 2), 18);
  assert.equal(targetAttackTotal(resolved, 0), 16);
  assert.equal(targetAttackTotal(resolved, -2), 14);
});

test("attack target groups preserve first-seen range order", () => {
  const groups = groupAttackTargets([
    { name: "A", range: "cqb", rangeLabel: "CQB" },
    { name: "B", range: "far", rangeLabel: "Far" },
    { name: "C", range: "cqb", rangeLabel: "CQB" }
  ]);
  assert.deepEqual(groups.map(group => group.id), ["cqb", "far"]);
  assert.deepEqual(groups[0].targets.map(target => target.name), ["A", "C"]);
});
