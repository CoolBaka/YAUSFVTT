import assert from "node:assert/strict";
import test from "node:test";
import { attackCaption, overlayCaptions } from "../scripts/helpers/case-file.mjs";
import { equippedAttackRows } from "../scripts/helpers/equipment-order.mjs";
import { customAttackData, fistsAttackData, weaponAttackData } from "../scripts/helpers/items.mjs";
import { collectSkillEffectTotals } from "../scripts/rules/effects.mjs";

// Use YAUS defaults for skill assignments, parameters and fists damage.
globalThis.game = { settings: { get: () => undefined }, i18n: { localize: key => key } };

function makeActor() {
  return { system: {
    parameterValues: { agi: 3 },
    skills: [
      { id: "default-shooting", name: "Firearms", level: 2 },
      { id: "default-hand-to-hand", name: "Hand-to-Hand", level: 1 }
    ],
    features: [{ effects: [{ target: "skill.default-shooting", value: 2 }] }],
    equipment: [
      { id: "gun", type: "weapon", weaponType: "rangedAgi", equipped: true, attackBonus: 1, damage: "1d6" },
      { id: "gloves", equipped: true, effects: [{ target: "skill.default-hand-to-hand", value: 2 }] },
      { id: "spare", equipped: false, effects: [{ target: "skill.default-shooting", value: 4 }] }
    ],
    attacks: [{ id: "kick", specialParameter: "agi", specialSkill: "default-hand-to-hand", damage: "1d4" }]
  } };
}

test("sheet and overlay include skill effects in attacks and fists damage", () => {
  const actor = makeActor();
  const { attacks, equipment } = actor.system;
  const totals = collectSkillEffectTotals(actor.system);
  const gun = weaponAttackData(equipment[0], actor);
  const kick = customAttackData(attacks[0], actor);
  const fists = fistsAttackData(actor);
  assert.equal(attackCaption(actor, gun, false, totals), "+8 · 1d6");
  assert.equal(attackCaption(actor, kick, false, totals), "+6 · 1d4");
  assert.equal(attackCaption(actor, fists, false, totals), "+6 · 1d2 + 3");
  const rows = equippedAttackRows(attacks, equipment, ["item:gun", "attack:kick"]);
  assert.equal(overlayCaptions(actor, rows), "+6 · 1d2 + 3");
  assert.deepEqual(rows.map(row => row.caption), ["+8 · 1d6", "+6 · 1d4"]);
  assert.deepEqual(actor.system.skills.map(skill => skill.level), [2, 1]);
});

test("penalties cannot reduce a skill below zero and unskilled attacks still work", () => {
  const actor = makeActor();
  actor.system.features[0].effects[0].value = -5;
  assert.equal(attackCaption(actor, weaponAttackData(actor.system.equipment[0], actor)), "+4 · 1d6");
  actor.system.skills = [];
  assert.equal(attackCaption(actor, fistsAttackData(actor)), "+3 · 1d2 + 0");
  assert.equal(attackCaption(actor, null), "");
});
