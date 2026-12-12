import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_NPC_POOL_OFFSETS,
  defaultParameterDefinitions,
  materializeParameterValues,
  normalizeParameterDefinitions,
  parameterMinimum,
  readParameterValue
} from "../scripts/rules/parameters.mjs";
import { randomizeNpcParameters } from "../scripts/rules/npc-random.mjs";

const definitions = normalizeParameterDefinitions([
  ...defaultParameterDefinitions(),
  { id: "abyss", kind: "additional", label: "Abyss", max: 1 }
]);
const baseDefinitions = definitions.filter(definition => definition.kind === "base");
const abyss = definitions.find(definition => definition.id === "abyss");

test("base parameters have a minimum of 1 and additional parameters may be 0", () => {
  for (const definition of baseDefinitions) {
    assert.equal(parameterMinimum(definition), 1);
  }
  assert.equal(parameterMinimum(abyss), 0);
});

test("newly added additional parameters materialize at 0", () => {
  const values = materializeParameterValues({
    str: 1,
    agi: 1,
    will: 1,
    mind: 1
  }, definitions);
  assert.equal(values.abyss, 0);
});

test("stored additional parameter values may be 0", () => {
  assert.equal(readParameterValue({ abyss: 0 }, abyss), 0);
  assert.equal(readParameterValue({ abyss: 1 }, abyss), 1);
});

test("NPC randomization enforces base minima and can leave additional parameters at 0", () => {
  const result = randomizeNpcParameters({
    definitions,
    preset: "weak",
    offsets: DEFAULT_NPC_POOL_OFFSETS,
    rng: () => 0
  });

  assert.equal(result.values.abyss, 0);
  for (const definition of baseDefinitions) {
    assert.ok(result.values[definition.id] >= 1);
  }
  assert.equal(Object.values(result.values).reduce((sum, value) => sum + value, 0), result.pool);
});
