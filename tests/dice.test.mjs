import test from "node:test";
import assert from "node:assert/strict";
import {
  DIE_FACE_MAP,
  OUTCOMES,
  attackHitsTarget,
  mapDieFace,
  resolveRoll
} from "../scripts/rules/dice.mjs";
import { YausRuleError } from "../scripts/rules/errors.mjs";

test("all die faces map according to the rules", () => {
  assert.deepEqual({ ...DIE_FACE_MAP }, {
    1: 0,
    2: 2,
    3: 3,
    4: 4,
    5: 5,
    6: 8
  });
  assert.equal(mapDieFace(1), 0);
  assert.equal(mapDieFace(6), 8);
});

test("ROLL-01 mapped dice plus parameter and skill", () => {
  const result = resolveRoll({
    rawDice: [1, 2],
    parameterValue: 3,
    skillLevel: 2
  });
  assert.deepEqual(result.mappedDice, [0, 2]);
  assert.equal(result.total, 7);
  assert.equal(result.outcome, OUTCOMES.NO_DIFFICULTY);
});

test("ROLL-02 double high faces", () => {
  const result = resolveRoll({
    rawDice: [6, 5],
    parameterValue: 1,
    skillLevel: 1
  });
  assert.deepEqual(result.mappedDice, [8, 5]);
  assert.equal(result.total, 15);
});

test("ROLL-03 mixed one and six adds manual modifier", () => {
  const result = resolveRoll({ rawDice: [1, 6], modifier: 2 });
  assert.equal(result.total, 10);
  assert.equal(result.criticalSuccess, false);
  assert.equal(result.criticalFailure, false);
});

test("ROLL-04 double six auto-succeeds against impossible difficulty", () => {
  const result = resolveRoll({ rawDice: [6, 6], difficulty: 23 });
  assert.equal(result.total, 16);
  assert.equal(result.outcome, OUTCOMES.CRITICAL_SUCCESS);
});

test("ROLL-05 double one auto-fails regardless of modifiers", () => {
  const result = resolveRoll({
    rawDice: [1, 1],
    parameterValue: 6,
    skillLevel: 6,
    modifier: 100,
    difficulty: 9
  });
  assert.ok(result.total > 9);
  assert.equal(result.outcome, OUTCOMES.CRITICAL_FAILURE);
});

test("ROLL-06 equality meets difficulty", () => {
  const result = resolveRoll({
    rawDice: [4, 5],
    parameterValue: 2,
    skillLevel: 3,
    modifier: -1,
    difficulty: 13
  });
  assert.equal(result.total, 13);
  assert.equal(result.outcome, OUTCOMES.SUCCESS);
});

test("ROLL-07 no difficulty does not declare success", () => {
  const result = resolveRoll({ rawDice: [4, 5] });
  assert.equal(result.outcome, OUTCOMES.NO_DIFFICULTY);
});

test("ROLL-08 critical metadata is based on raw dice", () => {
  const noCritical = resolveRoll({ rawDice: [3, 4], modifier: 100 });
  assert.equal(noCritical.criticalSuccess, false);
  assert.equal(noCritical.criticalFailure, false);
});

test("range modifier is added to the total", () => {
  const result = resolveRoll({
    rawDice: [3, 4],
    parameterValue: 2,
    skillLevel: 1,
    modifier: 1,
    rangeModifier: -2,
    difficulty: 10
  });
  assert.equal(result.total, 9);
  assert.equal(result.rangeModifier, -2);
  assert.equal(result.outcome, OUTCOMES.FAILURE);
});

test("criticals are detected without a difficulty, including attacks", () => {
  assert.equal(
    resolveRoll({ rawDice: [6, 6] }).outcome,
    OUTCOMES.CRITICAL_SUCCESS
  );
  assert.equal(
    resolveRoll({ rawDice: [1, 1] }).outcome,
    OUTCOMES.CRITICAL_FAILURE
  );
});

test("critical success and failure override attack Defense", () => {
  assert.equal(attackHitsTarget(5, 20), false);
  assert.equal(attackHitsTarget(20, 20), true);
  assert.equal(
    attackHitsTarget(5, 20, { criticalSuccess: true }),
    true
  );
  assert.equal(
    attackHitsTarget(99, 20, { criticalFailure: true }),
    false
  );
});

test("invalid dice and modifiers are rejected", () => {
  assert.throws(() => resolveRoll({ rawDice: [1] }), YausRuleError);
  assert.throws(() => resolveRoll({ rawDice: [1, 7] }), YausRuleError);
  assert.throws(() => resolveRoll({ rawDice: [1, 2], modifier: 1.5 }), YausRuleError);
  assert.throws(() => resolveRoll({ rawDice: [1, 2], rangeModifier: 1.5 }), YausRuleError);
  assert.throws(() => resolveRoll({ rawDice: [1, 2], difficulty: -1 }), YausRuleError);
});
