import test from "node:test";
import assert from "node:assert/strict";
import { buildAttackTargets } from "../scripts/services/rolls.mjs";
import { actorStressState } from "../scripts/helpers/actor-conditions.mjs";
import { injuryThresholdFor } from "../scripts/helpers/conditions.mjs";

const settings = { stressPenalty: 2 };
globalThis.game = {
  user: { isGM: false },
  settings: { get: (_, key) => settings[key] },
  i18n: { localize: key => key }
};
const actor = {
  documentName: "Actor",
  uuid: "Actor.test",
  system: { resources: { health: { max: 12, value: 12 }, stress: { max: 11, value: 6 } } }
};
const target = { actor, defense: 12 };
async function attack(damage, roll = {}, options = {}) {
  const [row] = await buildAttackTargets([target], { total: damage }, { total: 13, ...roll }, options);
  return row;
}

test("range changes one shared roll into a miss, half hit and full hit", async () => {
  const rows = await buildAttackTargets([-1, 0, 1].map(rangeModifier => ({ ...target, rangeModifier })),
    { total: 7 }, { total: 12 });
  assert.deepEqual(rows.map(row => row.damage), [null, 3, 7]);
  assert.deepEqual(rows.map(row => row.pendingDamage?.hp), [undefined, -3, -7]);
  assert.equal(rows[1].injuryCheckDC, null);
  assert.equal(rows[2].injury, true);
});

test("equality halves modified damage but preserves separate effects", async () => {
  const row = await attack(7, { total: 12 }, { extraAttackerEffects: [
    { target: "damage", value: 2 }, { target: "targetStress", value: 3 }
  ] });
  assert.equal(row.fullDamage, 9);
  assert.equal(row.pendingDamage.hp, -4);
  assert.equal(row.pendingDamage.stress, 3);
  assert.equal(row.injuryCheckDC, 12);
});

test("one damage rounds to a visible zero and never queues damage", async () => {
  const row = await attack(1, { total: 12 });
  assert.equal(row.damage, 0);
  assert.equal(row.showDamage, true);
  assert.equal(row.damagePending, false);
  assert.equal(row.hit, true);
});

test("critical results and disabled ranges override equality", async () => {
  assert.equal((await attack(7, { total: 12, criticalSuccess: true })).damage, 7);
  assert.equal((await attack(7, { total: 12, criticalFailure: true })).hit, false);
  const [disabled] = await buildAttackTargets([{ ...target, rangeDisabled: true }], { total: 7 }, { total: 12 });
  assert.equal(disabled.hit, false);
});

test("strict fractional boundaries, inclusive static values and automatic priority", async () => {
  assert.equal(injuryThresholdFor(12, "quarter"), 4);
  assert.equal(injuryThresholdFor(12, "half"), 7);
  assert.equal((await attack(6)).injuryCheckDC, 14);
  Object.assign(settings, { injuryCheckMode: "static", injuryCheckStatic: 2,
    injuryThresholdMode: "static", injuryThresholdStatic: 5 });
  try {
    assert.equal((await attack(2)).injuryCheckDC, 10);
    const auto = await attack(5);
    assert.equal(auto.injury, true);
    assert.equal(auto.injuryCheckDC, null);
  } finally {
    for (const key of Object.keys(settings)) if (key.startsWith("injury")) delete settings[key];
  }
});

test("six Stress out of eleven incurs the penalty", () => {
  assert.equal(actorStressState(actor).warning.level, "yellow");
});

test("PC priority precedes AGI, exact PC ties keep a shared random order", async () => {
  globalThis.Combat = class { _sortCombatants() { return 0; } };
  const { YausCombat } = await import("../scripts/documents/combat.mjs");
  const combat = new YausCombat();
  const entry = (id, type, agi, initiative = 6) =>
    ({ id, initiative, actor: { type, system: { parameterValues: { agi } } } });
  const entries = [entry("x", "npc", 8), entry("b", "character", 2),
    entry("c", "character", 3), entry("a", "character", 2), entry("y", "npc", 1, 7)];
  for (const list of [entries, [...entries].reverse()]) {
    assert.deepEqual(list.sort(combat._sortCombatants.bind(combat)).map(x => x.id), ["y", "c", "a", "b", "x"]);
  }
});
