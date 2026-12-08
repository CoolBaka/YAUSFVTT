import test from "node:test";
import assert from "node:assert/strict";
import {
  advancementPhase,
  parameterRemovalRefund,
  parameterStepCost,
  parameterStepRefund,
  skillRemovalRefund,
  skillStepCost,
  skillStepRefund,
  skillTotalCost
} from "../scripts/rules/advancement.mjs";
import { YausRuleError } from "../scripts/rules/errors.mjs";

test("ADV-01 parameter advancement uses next level x4 x multiplier", () => {
  assert.equal(parameterStepCost(3, { phase: "advancement", multiplier: 2 }), 24);
});

test("ADV-02/03 ordinary and professional skill advancement", () => {
  assert.equal(skillStepCost(5, { phase: "advancement", multiplier: 3 }), 15);
  assert.equal(skillStepCost(5, {
    phase: "advancement",
    multiplier: 3,
    professional: true
  }), 30);
});

test("ADV-04/05 skill creation totals", () => {
  assert.equal(skillTotalCost(4, { phase: "creation" }), 10);
  assert.equal(skillTotalCost(4, { phase: "creation", professional: true }), 20);
  assert.equal(skillStepCost(3, { phase: "creation", professional: true }), 6);
});

test("ADV-06 parameter decrement and removal refunds", () => {
  assert.equal(parameterStepRefund(6, { phase: "advancement", multiplier: 1 }), 24);
  assert.equal(parameterRemovalRefund(4, { phase: "advancement", multiplier: 1 }), 40);
  assert.equal(parameterRemovalRefund(2, { phase: "creation" }), 2);
});

test("ADV-07/08 skill deletion refunds current phase", () => {
  assert.equal(skillRemovalRefund(4, {
    phase: "advancement",
    multiplier: 2
  }), 20);
  assert.equal(skillRemovalRefund(3, {
    phase: "advancement",
    multiplier: 3,
    professional: true
  }), 36);
  assert.equal(skillRemovalRefund(3, {
    phase: "creation",
    professional: true
  }), 12);
});

test("skill decrement refunds only the current level step", () => {
  assert.equal(skillStepRefund(4, { phase: "advancement", multiplier: 2 }), 8);
  assert.equal(skillStepRefund(4, { phase: "creation", professional: true }), 8);
});

test("skill level 0 costs zero in both phases", () => {
  assert.equal(skillTotalCost(0, { phase: "creation" }), 0);
  assert.equal(skillTotalCost(0, { phase: "creation", professional: true }), 0);
  assert.equal(skillTotalCost(0, { phase: "advancement", multiplier: 3 }), 0);
  assert.equal(skillStepCost(1, { phase: "creation" }), 1);
});

test("invalid levels, phases and multipliers are rejected", () => {
  assert.throws(() => parameterStepCost(0, { phase: "advancement" }), YausRuleError);
  assert.throws(() => skillStepCost(1, { phase: "advancement", multiplier: 4 }), YausRuleError);
  assert.throws(() => parameterStepRefund(0, { phase: "creation" }), YausRuleError);
});

test("phase defaults to creation for migration-safe data", () => {
  assert.equal(advancementPhase(undefined), "creation");
  assert.equal(advancementPhase({ phase: "advancement" }), "advancement");
});
