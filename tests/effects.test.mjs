import test from "node:test";
import assert from "node:assert/strict";
import {
  collectEffectTotals,
  normalizeEffect,
  normalizeEffects
} from "../scripts/rules/effects.mjs";
import {
  actorSkillsFromDefaults,
  defaultSkillDefinitions,
  normalizeDefaultSkills
} from "../scripts/rules/default-skills.mjs";

test("effects normalize target categories and ignore zero values", () => {
  assert.deepEqual(normalizeEffect({ category: "parameter", target: "str", value: 2 }), {
    category: "parameter",
    target: "parameter.str",
    value: 2
  });
  assert.deepEqual(normalizeEffect({ target: "stat.healthMax", value: -1 }), {
    category: "stat",
    target: "stat.healthMax",
    value: -1
  });
  assert.equal(normalizeEffect({ target: "stat.healthMax", value: 0 }), null);
  assert.deepEqual(
    normalizeEffects([
      { target: "variable.fateMax", value: 1 },
      { target: "", value: 3 }
    ]),
    [{ category: "variable", target: "variable.fateMax", value: 1 }]
  );
});

test("effect totals include skills, features, and only equipped items", () => {
  const totals = collectEffectTotals({
    skills: [{ effects: [{ target: "stat.healthMax", value: 1 }] }],
    features: [{ effects: [{ target: "parameter.str", value: 2 }] }],
    equipment: [
      {
        type: "armor",
        equipped: true,
        defense: 2,
        effects: [{ target: "stat.defense", value: 1 }]
      },
      {
        type: "clothing",
        equipped: false,
        defense: 5,
        effects: [{ target: "stat.initiative", value: 4 }]
      }
    ]
  });

  assert.equal(totals.stats.healthMax, 1);
  assert.equal(totals.stats.defense, 3);
  assert.equal(totals.parameters.str, 2);
  assert.equal(totals.stats.initiative, undefined);
});

test("default skills include the six requested entries at level zero", () => {
  const definitions = defaultSkillDefinitions();
  assert.deepEqual(
    definitions.map(skill => skill.id),
    [
      "default-acrobatics",
      "default-stealth",
      "default-endurance",
      "default-hand-to-hand",
      "default-melee",
      "default-shooting"
    ]
  );
  assert.equal(definitions.find(skill => skill.id === "default-shooting").professional, true);
  assert.deepEqual(definitions.find(skill => skill.id === "default-endurance").effects, [
    { category: "stat", target: "stat.healthMax", value: 1 }
  ]);

  const actorSkills = actorSkillsFromDefaults(definitions);
  assert.ok(actorSkills.every(skill => skill.level === 0 && skill.default === true));
});

test("default skill normalization removes duplicates and invalid entries", () => {
  const normalized = normalizeDefaultSkills([
    { id: "a", name: "A", professional: false, effects: [] },
    { id: "a", name: "Duplicate", professional: true, effects: [] },
    { id: "", name: "Missing ID", effects: [] },
    { id: "b", name: "B", professional: true, effects: [{ target: "stat.defense", value: 2 }] }
  ]);
  assert.deepEqual(normalized.map(skill => skill.id), ["a", "b"]);
  assert.equal(normalized[1].professional, true);
  assert.deepEqual(normalized[1].effects, [
    { category: "stat", target: "stat.defense", value: 2 }
  ]);
});
