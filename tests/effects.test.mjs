import test from "node:test";
import assert from "node:assert/strict";
import {
  collectAttackEffects,
  collectEffectSources,
  collectEffectTotals,
  collectSkillEffectTotals,
  combineStatModifiers,
  effectiveSkillLevel,
  filterAttackEffects,
  normalizeEffect,
  normalizeEffects,
  resolveHitEffectDeltas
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

test("per-level mechanical changes use stored levels only", () => {
  const skill = {
    id: "focused",
    name: "Focused",
    level: 2,
    effects: [
      { target: "skill.focused", value: 2, mode: "changeLevel" },
      { target: "stat.healthMax", value: 1, perLevel: true },
      { category: "onHit", target: "event.damage", value: 1, perLevel: true }
    ]
  };
  const skillTotals = collectSkillEffectTotals({ skills: [skill] });
  assert.equal(effectiveSkillLevel(skill, skillTotals), 4);
  assert.equal(collectEffectTotals({ skills: [skill] }).stats.healthMax, 2);
  assert.equal(collectAttackEffects({ skills: [skill] })[0].value, 2);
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

test("event and skill effects normalize their extra options", () => {
  assert.deepEqual(normalizeEffect({
    category: "onBeingHit",
    target: "event.damage",
    value: -1,
    attackType: "melee"
  }), {
    category: "onBeingHit",
    target: "event.damage",
    value: -1,
    attackType: "melee"
  });
  assert.deepEqual(normalizeEffect({
    category: "skill",
    target: "skill.default-stealth",
    value: -2,
    mode: "changeLevel"
  }), {
    category: "skill",
    target: "skill.default-stealth",
    value: -2,
    mode: "changeLevel"
  });
  assert.deepEqual(normalizeEffect({
    category: "skill",
    target: "skill.default-stealth",
    value: 0,
    mode: "limitMax"
  }), {
    category: "skill",
    target: "skill.default-stealth",
    value: 0,
    mode: "limitMax"
  });
  assert.deepEqual(normalizeEffect({
    category: "onHit",
    target: "event.damage",
    value: 2,
    attackType: "invalid"
  }), {
    category: "onHit",
    target: "event.damage",
    value: 2,
    attackType: "any"
  });
  assert.deepEqual(normalizeEffect({
    category: "skill",
    target: "skill.default-stealth",
    value: 2,
    mode: "limitMax",
    perLevel: true
  }), {
    category: "skill",
    target: "skill.default-stealth",
    value: 2,
    mode: "limitMax"
  });
  assert.equal(normalizeEffect({
    category: "skill",
    target: "event.damage",
    value: 1
  }), null);
  assert.deepEqual(normalizeEffect({
    category: "skill",
    target: "skill.default-stealth",
    value: -2,
    mode: "limitMax"
  }), {
    category: "skill",
    target: "skill.default-stealth",
    value: 0,
    mode: "limitMax"
  });
});

test("skill effects collect level changes and the lowest maximum", () => {
  const effects = collectSkillEffectTotals({
    skills: [{
      id: "stealth",
      level: 2,
      effects: [{ target: "skill.stealth", value: -1, mode: "changeLevel" }]
    }],
    features: [{
      effects: [
        { target: "skill.stealth", value: 2, mode: "limitMax" },
        { target: "skill.stealth", value: 1, mode: "limitMax" }
      ]
    }],
    equipment: [
      {
        equipped: true,
        effects: [{ target: "skill.stealth", value: -2, mode: "changeLevel" }]
      },
      {
        equipped: false,
        effects: [{ target: "skill.stealth", value: -9, mode: "changeLevel" }]
      }
    ]
  });
  assert.equal(effects.changes.stealth, -3);
  assert.equal(effects.limits.stealth, 1);
  assert.equal(effectiveSkillLevel({ id: "stealth", level: 4 }, effects), 1);
  assert.equal(effectiveSkillLevel({ id: "stealth", level: 1 }, {
    changes: { stealth: -5 }
  }), 0);
});

test("attack effects collect active on-hit and on-being-hit entries", () => {
  const effects = collectAttackEffects({
    skills: [{
      level: 3,
      effects: [{
        category: "onHit",
        target: "event.targetStress",
        value: 1,
        perLevel: true,
        attackType: "melee"
      }]
    }],
    features: [{
      effects: [{
        category: "onBeingHit",
        target: "event.damage",
        value: -1,
        attackType: "any"
      }]
    }],
    equipment: [
      {
        equipped: true,
        effects: [{
          category: "onHit",
          target: "event.ownHp",
          value: 2,
          attackType: "ranged"
        }]
      },
      {
        equipped: false,
        effects: [{
          category: "onHit",
          target: "event.ownHp",
          value: 9,
          attackType: "any"
        }]
      }
    ]
  });

  assert.deepEqual(
    effects.map(effect => ({ category: effect.category, target: effect.target, value: effect.value })),
    [
      { category: "onHit", target: "targetStress", value: 3 },
      { category: "onBeingHit", target: "damage", value: -1 },
      { category: "onHit", target: "ownHp", value: 2 }
    ]
  );
});

test("hit deltas apply damage modifiers and resource changes", () => {
  const deltas = resolveHitEffectDeltas({
    attackerEffects: [
      { target: "damage", value: 1 },
      { target: "targetStress", value: 3 }
    ],
    defenderEffects: [
      { target: "damage", value: -1 },
      { target: "ownStress", value: 1 },
      { target: "targetHp", value: -2 }
    ],
    damage: 5
  });
  assert.deepEqual(deltas, {
    damage: 5,
    targetHpDelta: -5,
    targetStressDelta: 4,
    attackerHpDelta: -2,
    attackerStressDelta: 0
  });
});

test("armor can reduce incoming damage to zero", () => {
  assert.deepEqual(resolveHitEffectDeltas({
    defenderEffects: [{ target: "damage", value: -1 }],
    damage: 1
  }), {
    damage: 0,
    targetHpDelta: 0,
    targetStressDelta: 0,
    attackerHpDelta: 0,
    attackerStressDelta: 0
  });
});

test("attack effects filter by event category and attack type", () => {
  const effects = [
    { category: "onHit", attackType: "any", target: "targetStress", value: 1 },
    { category: "onHit", attackType: "melee", target: "damage", value: 2 },
    { category: "onHit", attackType: "ranged", target: "damage", value: 3 },
    { category: "onBeingHit", attackType: "melee", target: "damage", value: -1 }
  ];
  assert.deepEqual(
    filterAttackEffects(effects, "onHit", "melee")
      .map(effect => effect.target),
    ["targetStress", "damage"]
  );
  assert.deepEqual(
    filterAttackEffects(effects, "onHit", "ranged")
      .map(effect => effect.target),
    ["targetStress", "damage"]
  );
  assert.deepEqual(
    filterAttackEffects(effects, "onBeingHit", "melee")
      .map(effect => effect.target),
    ["damage"]
  );
  assert.equal(filterAttackEffects(effects, "onBeingHit", "ranged").length, 0);
});
