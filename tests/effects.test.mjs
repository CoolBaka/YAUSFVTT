import test from "node:test";
import assert from "node:assert/strict";
import {
  collectEffectSources,
  collectEffectTotals,
  combineStatModifiers,
  normalizeEffect,
  normalizeEffects
} from "../scripts/rules/effects.mjs";
import {
  actorSkillsFromDefaults,
  defaultSkillDefinitions,
  normalizeDefaultSkills
} from "../scripts/rules/default-skills.mjs";
import { computeDerived } from "../scripts/rules/derived.mjs";
import { defaultParameterDefinitions } from "../scripts/rules/parameters.mjs";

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
  assert.deepEqual(normalizeEffect({ target: "stat.healthMax", value: 1, perLevel: true }), {
    category: "stat",
    target: "stat.healthMax",
    value: 1,
    perLevel: true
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

test("mechanical stat changes combine with manual resource modifiers", () => {
  const totals = collectEffectTotals({
    skills: [{ effects: [{ target: "stat.healthMax", value: 2 }] }],
    features: [{ effects: [{ target: "stat.stressMax", value: 3 }] }],
    equipment: [
      {
        type: "armor",
        equipped: true,
        defense: 4,
        effects: [{ target: "stat.defense", value: 1 }]
      },
      {
        type: "weapon",
        equipped: true,
        effects: [{ target: "stat.initiative", value: 2 }]
      }
    ]
  });

  const combined = combineStatModifiers({
    stats: totals.stats,
    manual: { health: -1, stress: 1, defense: 2, initiative: -2 }
  });

  assert.deepEqual(combined, {
    health: 1,
    stress: 4,
    defense: 7,
    initiative: 0
  });
});

test("skill, feature, and item changes still flow into derived stats", () => {
  const totals = collectEffectTotals({
    skills: [{ effects: [{ target: "stat.healthMax", value: 2 }] }],
    features: [{ effects: [{ target: "stat.stressMax", value: 3 }] }],
    equipment: [
      {
        type: "armor",
        equipped: true,
        defense: 4,
        effects: [{ target: "stat.defense", value: 1 }]
      },
      {
        type: "weapon",
        equipped: true,
        effects: [{ target: "stat.initiative", value: 2 }]
      }
    ]
  });
  const modifiers = combineStatModifiers({
    stats: totals.stats,
    manual: { health: -1, stress: 1, defense: 2, initiative: -2 }
  });
  const derived = computeDerived({
    definitions: defaultParameterDefinitions(),
    parameters: { str: 1, agi: 1, will: 1, mind: 1 },
    modifiers
  });

  assert.deepEqual(derived, {
    healthMax: 13,
    stressMax: 16,
    defense: 17,
    initiative: 2
  });
});

test("per-level skill effects multiply by skill level", () => {
  const totals = collectEffectTotals({
    skills: [{
      name: "Endurance",
      level: 5,
      effects: [{ target: "stat.healthMax", value: 1, perLevel: true }]
    }],
    features: [{
      effects: [{ target: "stat.healthMax", value: 2, perLevel: true }]
    }]
  });
  assert.equal(totals.stats.healthMax, 7);
});

test("effect sources list effective skill, feature, and item values", () => {
  const sources = collectEffectSources({
    skills: [{
      id: "endurance",
      name: "Endurance",
      level: 5,
      effects: [{ target: "stat.healthMax", value: 1, perLevel: true }]
    }],
    features: [{
      id: "tough",
      name: "Tough",
      effects: [{ target: "stat.healthMax", value: 2 }]
    }],
    equipment: [
      {
        id: "mail",
        name: "Mail",
        type: "armor",
        equipped: true,
        defense: 2,
        effects: [{ target: "stat.defense", value: 1 }]
      },
      {
        name: "Cloak",
        type: "clothing",
        equipped: false,
        defense: 9,
        effects: [{ target: "stat.defense", value: 5 }]
      }
    ]
  });

  assert.deepEqual(sources.stats.healthMax, [
    { id: "endurance", name: "Endurance", kind: "skill", value: 5, perLevel: true, level: 5 },
    { id: "tough", name: "Tough", kind: "feature", value: 2, perLevel: false, level: null }
  ]);
  assert.deepEqual(sources.stats.defense, [
    { id: "mail", name: "Mail", kind: "item", value: 3, perLevel: false, level: null }
  ]);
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
    { category: "stat", target: "stat.healthMax", value: 1, perLevel: true }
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
