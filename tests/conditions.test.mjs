import test from "node:test";
import assert from "node:assert/strict";
import {
  fatePenaltyFor,
  injuryThresholdFor,
  stressThresholdFor,
  stressWarningFor
} from "../scripts/helpers/conditions.mjs";
import {
  parameterMaximum,
  normalizeParameterDefinitions
} from "../scripts/rules/parameters.mjs";
import { randomizeNpcParameters } from "../scripts/rules/npc-random.mjs";

test("injury thresholds start above half and quarter health", () => {
  assert.equal(injuryThresholdFor(17, "half"), 9);
  assert.equal(injuryThresholdFor(17, "quarter"), 5);
  assert.equal(injuryThresholdFor(17, "static", 7), 7);
});

test("stress thresholds round down for half and three quarters", () => {
  assert.equal(stressThresholdFor(17, "half"), 8);
  assert.equal(stressThresholdFor(17, "threeQuarters"), 12);
});

test("stress warning escalates to red over maximum stress", () => {
  assert.equal(stressWarningFor(8, 20, 10, 2).level, "none");
  assert.equal(stressWarningFor(11, 20, 10, 2).level, "yellow");
  assert.equal(stressWarningFor(21, 20, 10, 2).level, "red");
});

test("Fate penalties only use the first three Fate points", () => {
  assert.equal(fatePenaltyFor(3, 3, "always"), 0);
  assert.equal(fatePenaltyFor(2, 3, "always"), -1);
  assert.equal(fatePenaltyFor(2, 3, "progressive"), -1);
  assert.equal(fatePenaltyFor(1, 3, "progressive"), -2);
  assert.equal(fatePenaltyFor(0, 5, "progressive"), -3);
  assert.equal(fatePenaltyFor(4, 5, "progressive"), 0);
});

test("parameter maximum respects the world parameter limit", () => {
  const [str, , , , abyss] = normalizeParameterDefinitions([
    { id: "abyss", kind: "additional", label: "Abyss", max: 6 }
  ]);
  assert.equal(parameterMaximum(str, 8), 8);
  assert.equal(parameterMaximum(str, 6), 6);
  assert.equal(parameterMaximum(abyss, 8), 6);
});

test("boss NPC randomization can exceed the normal parameter cap", () => {
  const definitions = normalizeParameterDefinitions([]);
  const normal = randomizeNpcParameters({
    definitions,
    preset: "normal",
    offsets: { normal: 12 },
    limit: 8,
    boss: false,
    rng: () => 0.999
  });
  assert.ok(Object.values(normal.values).every(value => value <= 6));

  const boss = randomizeNpcParameters({
    definitions,
    preset: "normal",
    offsets: { normal: 12 },
    limit: 8,
    boss: true,
    rng: () => 0.999
  });
  assert.ok(Object.values(boss.values).some(value => value > 6));
});
