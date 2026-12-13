import test from "node:test";
import assert from "node:assert/strict";
import { buildAttackTargets } from "../scripts/services/rolls.mjs";

globalThis.game = {
  user: { isGM: true },
  i18n: {
    localize: key => key
  }
};

test("multi-range attacks share one dice result and use per-target range totals", async () => {
  const resolved = {
    total: 18,
    rangeModifier: 2,
    criticalSuccess: false,
    criticalFailure: false
  };
  const targets = [
    { name: "Close target", defense: 15, range: "cqb", rangeLabel: "CQB", rangeModifier: 2 },
    { name: "Far target", defense: 19, range: "far", rangeLabel: "Far", rangeModifier: 0 }
  ];
  const results = await buildAttackTargets(targets, { total: 5 }, resolved, {
    attacker: null,
    range: null,
    fallbackRangeModifier: 2,
    fallbackRangeId: "cqb"
  });
  assert.deepEqual(results.map(result => result.total), [18, 16]);
  assert.deepEqual(results.map(result => result.hit), [true, false]);
  assert.deepEqual(results.map(result => result.rangeModifier), [2, 0]);
  assert.equal(results[0].damage, 5);
  assert.equal(results[1].damage, null);
});

test("legacy targets without stored modifiers fall back to their matching range", async () => {
  const resolved = {
    total: 15,
    rangeModifier: 1,
    criticalSuccess: false,
    criticalFailure: false
  };
  const results = await buildAttackTargets([
    { name: "Matching", defense: 14, range: "close" },
    { name: "Other", defense: 10, range: "far" }
  ], null, resolved, {
    attacker: null,
    range: null,
    fallbackRangeModifier: 1,
    fallbackRangeId: "close"
  });
  assert.deepEqual(results.map(result => result.total), [15, 14]);
});

test("disabled target ranges do not block other targets", async () => {
  const resolved = {
    total: 20,
    rangeModifier: 0,
    criticalSuccess: false,
    criticalFailure: false
  };
  const results = await buildAttackTargets([
    { name: "Allowed", defense: 10, range: "cqb", rangeLabel: "CQB", rangeDisabled: false },
    { name: "Disabled", defense: 10, range: "far", rangeLabel: "Far", rangeDisabled: true }
  ], { total: 5 }, resolved, {
    attacker: null,
    changes: []
  });
  assert.equal(results[0].result, "hit");
  assert.equal(results[1].result, "disabled");
  assert.equal(results[1].hit, false);
  assert.equal(results[1].damage, null);
});
