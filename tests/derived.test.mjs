import test from "node:test";
import assert from "node:assert/strict";
import { computeDerived } from "../scripts/rules/derived.mjs";
import {
  defaultParameterDefinitions,
  normalizeParameterDefinitions,
  readParameterValue
} from "../scripts/rules/parameters.mjs";

const definitions = defaultParameterDefinitions();

test("DER-01 Health formula", () => {
  const result = computeDerived({
    definitions,
    parameters: { str: 3, agi: 1, will: 2, mind: 1 },
    modifiers: { health: 1 }
  });
  assert.equal(result.healthMax, 16);
});

test("DER-02 Stress formula", () => {
  const result = computeDerived({
    definitions,
    parameters: { str: 1, agi: 1, will: 4, mind: 1 },
    modifiers: { stress: -1 }
  });
  assert.equal(result.stressMax, 17);
});

test("DER-03/04 Defense floors and uses configurable base", () => {
  const base = {
    definitions,
    parameters: { str: 1, agi: 3, will: 1, mind: 4 },
    defenseBase: 9
  };
  assert.equal(computeDerived(base).defense, 12);
  assert.equal(computeDerived({ ...base, modifiers: { defense: 1 } }).defense, 13);
  assert.equal(computeDerived({ ...base, defenseBase: 10 }).defense, 13);
});

test("DER-05 initiative formula", () => {
  const result = computeDerived({
    definitions,
    parameters: { str: 1, agi: 2, will: 1, mind: 5 },
    modifiers: { initiative: -1 }
  });
  assert.equal(result.initiative, 6);
});

test("DER-06 renamed stable ID does not alter formulas", () => {
  const renamed = normalizeParameterDefinitions([{
    id: "str",
    kind: "base",
    label: "Might",
    abbreviation: "MGT"
  }]);
  const original = computeDerived({
    definitions,
    parameters: { str: 4, agi: 1, will: 2, mind: 1 }
  });
  const result = computeDerived({
    definitions: renamed,
    parameters: { str: 4, agi: 1, will: 2, mind: 1 }
  });
  assert.deepEqual(result, original);
});

test("DER-07 additional parameters do not affect derived stats", () => {
  const withAdditional = normalizeParameterDefinitions([
    ...definitions,
    { id: "abyss", kind: "additional", label: "Abyss", max: 1 }
  ]);
  const before = computeDerived({ definitions, parameters: { str: 1 } });
  const after = computeDerived({
    definitions: withAdditional,
    parameters: { str: 1, abyss: 6 }
  });
  assert.deepEqual(after, before);
});

test("missing parameter keys use base 1 and additional 0", () => {
  assert.equal(readParameterValue({}, definitions.find(d => d.id === "str")), 1);
  assert.equal(readParameterValue({}, {
    id: "abyss",
    kind: "additional",
    max: 1
  }), 0);
});

test("normalization always restores four ordered bases", () => {
  const normalized = normalizeParameterDefinitions([
    { id: "mind", kind: "base" },
    { id: "abyss", kind: "additional", label: "Abyss", max: 1 }
  ]);
  assert.deepEqual(normalized.slice(0, 4).map(d => d.id), ["str", "agi", "will", "mind"]);
  assert.equal(normalized[4].id, "abyss");
  assert.equal(normalized[4].max, 1);
});
