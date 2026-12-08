import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_NPC_POOL_OFFSETS,
  defaultParameterDefinitions,
  normalizeParameterDefinitions
} from "../scripts/rules/parameters.mjs";
import {
  npcPoolTotal,
  randomizeNpcParameters
} from "../scripts/rules/npc-random.mjs";
import { YausRuleError } from "../scripts/rules/errors.mjs";

const bases = defaultParameterDefinitions();

function sequenceRng(values) {
  let index = 0;
  return () => values[index++ % values.length];
}

test("NPC-01/02/03 default pool totals", () => {
  assert.equal(npcPoolTotal(bases, "weak", DEFAULT_NPC_POOL_OFFSETS), 13);
  assert.equal(npcPoolTotal(bases, "normal", DEFAULT_NPC_POOL_OFFSETS), 16);
  assert.equal(npcPoolTotal(bases, "strong", DEFAULT_NPC_POOL_OFFSETS), 19);
});

for (const [preset, expected] of [["weak", 13], ["normal", 16], ["strong", 19]]) {
  test(`NPC ${preset} generation has exact total and constraints`, () => {
    const result = randomizeNpcParameters({
      definitions: bases,
      preset,
      offsets: DEFAULT_NPC_POOL_OFFSETS,
      rng: sequenceRng([0.1, 0.5, 0.9, 0.3])
    });
    assert.equal(result.pool, expected);
    assert.equal(Object.values(result.values).reduce((a, b) => a + b, 0), expected);
    for (const value of Object.values(result.values)) {
      assert.ok(value >= 1 && value <= 6);
    }
  });
}

test("NPC-05/08 excluded and Abyss-capped parameters", () => {
  const definitions = normalizeParameterDefinitions([
    ...bases,
    { id: "abyss", kind: "additional", label: "Abyss", max: 1 },
    { id: "secret", kind: "additional", label: "Secret", max: 6, excludeFromNpc: true }
  ]);
  const result = randomizeNpcParameters({
    definitions,
    preset: "strong",
    offsets: DEFAULT_NPC_POOL_OFFSETS,
    rng: sequenceRng([0.99])
  });
  assert.ok("abyss" in result.values);
  assert.ok(result.values.abyss >= 0 && result.values.abyss <= 1);
  assert.equal("secret" in result.values, false);
  assert.equal(Object.values(result.values).reduce((a, b) => a + b, 0), 19);
});

test("NPC-06 impossible pools reject without producing values", () => {
  assert.throws(() => randomizeNpcParameters({
    definitions: bases,
    preset: "normal",
    offsets: { normal: 1000 },
    rng: sequenceRng([0.5])
  }), YausRuleError);
});

test("NPC-09 deterministic RNG produces deterministic values", () => {
  const options = {
    definitions: bases,
    preset: "normal",
    offsets: DEFAULT_NPC_POOL_OFFSETS,
    rng: sequenceRng([0.2, 0.7, 0.4, 0.8])
  };
  assert.deepEqual(
    randomizeNpcParameters(options).values,
    randomizeNpcParameters(options).values
  );
});

test("NPC generation validates definitions and preset", () => {
  assert.throws(() => randomizeNpcParameters({
    definitions: bases,
    preset: "legendary",
    offsets: DEFAULT_NPC_POOL_OFFSETS
  }), YausRuleError);
});
