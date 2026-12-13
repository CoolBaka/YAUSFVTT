import test from "node:test";
import assert from "node:assert/strict";

const rollTotals = new Map([
  ["1d6+1", 4],
  ["1d6", 3],
  ["2d6", 7],
  ["4+2d6", 11]
]);

class MockRoll {
  constructor(formula) {
    this.formula = String(formula);
    this.total = rollTotals.get(this.formula) ?? 0;
    this.options = {};
  }

  async evaluate() {
    return this;
  }

  static validate(formula) {
    return rollTotals.has(String(formula)) || String(formula) === "0";
  }
}

globalThis.Roll = MockRoll;
globalThis.foundry = {
  utils: {
    randomID: () => "random"
  }
};
globalThis.game = {
  user: { isGM: true },
  settings: { get: () => undefined },
  i18n: {
    localize: key => key,
    format: key => key
  }
};

const {
  criticalAttackEffects,
  criticalDamageMultiplier,
  criticalExtraFormula,
  normalizeCriticalConfig
} = await import("../scripts/helpers/critical.mjs");
const {
  rerollAttackDamage,
  rollAttackDamage
} = await import("../scripts/services/rolls.mjs");
const { addAttack } = await import("../scripts/services/actor-content.mjs");
const { customAttackData } = await import("../scripts/helpers/items.mjs");

function doubleDamage() {
  return normalizeCriticalConfig({
    critEnabled: true,
    critMode: "doubleDamage"
  });
}

function addDamage() {
  return normalizeCriticalConfig({
    critEnabled: true,
    critMode: "addDamage",
    critDamage: "1d6"
  });
}

function critEffect() {
  return normalizeCriticalConfig({
    critEnabled: true,
    critMode: "effect",
    critEffects: [{
      category: "onHit",
      target: "event.targetStress",
      value: 2,
      attackType: "melee"
    }]
  });
}

test("critical configuration normalizes raw and roll-stored shapes", () => {
  assert.deepEqual(normalizeCriticalConfig({
    critEnabled: true,
    critMode: "addDamage",
    critDamage: " 1d6 ",
    critEffects: []
  }), {
    enabled: true,
    mode: "addDamage",
    effects: [],
    damage: "1d6"
  });
  assert.deepEqual(normalizeCriticalConfig({
    enabled: true,
    mode: "effect",
    effects: [{ category: "onHit", target: "event.targetStress", value: 2 }],
    damage: ""
  }), {
    enabled: true,
    mode: "effect",
    effects: [{
      category: "onHit",
      target: "event.targetStress",
      value: 2,
      attackType: "any"
    }],
    damage: ""
  });
  assert.equal(normalizeCriticalConfig({ critEnabled: true, critMode: "bad" }).mode, "doubleDamage");
});

test("critical damage helpers respect the mode and critical flag", () => {
  assert.equal(criticalDamageMultiplier(doubleDamage(), true), 2);
  assert.equal(criticalDamageMultiplier(doubleDamage(), false), 1);
  assert.equal(criticalDamageMultiplier(addDamage(), true), 1);
  assert.equal(criticalExtraFormula(addDamage(), true), "1d6");
  assert.equal(criticalExtraFormula(addDamage(), false), "");
  assert.equal(criticalExtraFormula(doubleDamage(), true), "");
});

test("critical effects are on-hit only and match the attack type", () => {
  assert.deepEqual(criticalAttackEffects(critEffect(), true, "melee"), [{
    category: "onHit",
    target: "targetStress",
    value: 2,
    attackType: "melee"
  }]);
  assert.deepEqual(criticalAttackEffects(critEffect(), true, "ranged"), []);
  assert.deepEqual(criticalAttackEffects(critEffect(), false, "melee"), []);
  assert.deepEqual(criticalAttackEffects(doubleDamage(), true, "melee"), []);
});

test("double damage doubles the damage total only on a critical hit", async () => {
  const critical = await rollAttackDamage("1d6+1", "", doubleDamage(), true);
  assert.equal(critical.damage.total, 8);
  assert.equal(critical.damage.baseTotal, 4);
  assert.equal(critical.damage.critMultiplier, 2);
  assert.equal(critical.damage.formula, "1d6+1");
  assert.equal(critical.rolls.length, 1);

  const normal = await rollAttackDamage("1d6+1", "", doubleDamage(), false);
  assert.equal(normal.damage.total, 4);
  assert.equal(normal.damage.critMultiplier, 1);
});

test("add damage rolls the critical formula only on a critical hit", async () => {
  const critical = await rollAttackDamage("1d6+1", "", addDamage(), true);
  assert.equal(critical.damage.total, 7);
  assert.equal(critical.damage.baseTotal, 4);
  assert.equal(critical.damage.critExtraTotal, 3);
  assert.equal(critical.damage.formula, "1d6+1 + 1d6");
  assert.equal(critical.rolls.length, 2);

  const normal = await rollAttackDamage("1d6+1", "", addDamage(), false);
  assert.equal(normal.damage.total, 4);
  assert.equal(normal.damage.critExtraTotal, 0);
  assert.equal(normal.damage.formula, "1d6+1");
  assert.equal(normal.rolls.length, 1);
});

test("a critical-only formula can supply damage without base damage", async () => {
  const critical = await rollAttackDamage("", "", addDamage(), true);
  assert.equal(critical.damage.total, 3);
  assert.equal(critical.damage.baseTotal, 0);
  assert.equal(critical.damage.formula, "1d6");
  assert.equal(critical.rolls.length, 1);
});

test("rerolled damage follows a changed critical outcome without a damage roll", async () => {
  const normal = await rollAttackDamage("1d6+1", "", doubleDamage(), false);
  const critical = await rerollAttackDamage(
    normal.damage,
    doubleDamage(),
    true,
    { rerollDamage: false }
  );
  assert.equal(critical.damage.total, 8);
  assert.equal(critical.damage.critical, true);
  assert.equal(critical.damage.formula, "1d6+1");
  assert.equal(critical.damage.criticalText, "×2");
  assert.equal(critical.rolls.length, 0);

  const backToNormal = await rerollAttackDamage(
    critical.damage,
    doubleDamage(),
    false,
    { rerollDamage: false }
  );
  assert.equal(backToNormal.damage.total, 4);
  assert.equal(backToNormal.damage.critical, false);
  assert.equal(backToNormal.damage.formula, "1d6+1");
  assert.equal(backToNormal.damage.criticalText, "");
});

test("a newly critical add-damage reroll gains the critical formula", async () => {
  const normal = await rollAttackDamage("1d6+1", "", addDamage(), false);
  const critical = await rerollAttackDamage(
    normal.damage,
    addDamage(),
    true,
    { rerollDamage: false }
  );
  assert.equal(critical.damage.total, 7);
  assert.equal(critical.damage.critExtraTotal, 3);
  assert.equal(critical.damage.formula, "1d6+1 + 1d6");
  assert.equal(critical.rolls.length, 1);

  const backToNormal = await rerollAttackDamage(
    critical.damage,
    addDamage(),
    false,
    { rerollDamage: false }
  );
  assert.equal(backToNormal.damage.total, 4);
  assert.equal(backToNormal.damage.critExtraTotal, 0);
  assert.equal(backToNormal.damage.formula, "1d6+1");
  assert.equal(backToNormal.damage.formula.includes("1d6 + 1d6"), false);
});

test("a critical-only formula is removed when the result becomes non-critical", async () => {
  const critical = await rollAttackDamage("", "", addDamage(), true);
  assert.equal(critical.damage.formula, "1d6");
  assert.equal(critical.damage.total, 3);

  const normal = await rerollAttackDamage(
    critical.damage,
    addDamage(),
    false,
    { rerollDamage: false }
  );
  assert.equal(normal.damage, null);
});

test("damage formulas and totals return to their non-critical values", async () => {
  const original = await rollAttackDamage("1d6+1", "", addDamage(), false);
  const critical = await rerollAttackDamage(
    original.damage,
    addDamage(),
    true,
    { rerollDamage: false }
  );
  const back = await rerollAttackDamage(
    critical.damage,
    addDamage(),
    false,
    { rerollDamage: false }
  );
  assert.equal(back.damage.formula, original.damage.formula);
  assert.equal(back.damage.total, original.damage.total);
  assert.equal(back.damage.baseTotal, original.damage.baseTotal);
});

test("rerolling damage rolls the formula again with the current critical state", async () => {
  const previous = await rollAttackDamage("1d6+1", "", doubleDamage(), false);
  const critical = await rerollAttackDamage(
    previous.damage,
    doubleDamage(),
    true,
    { rerollDamage: true, baseFormula: "1d6+1" }
  );
  assert.equal(critical.damage.total, 8);
  assert.equal(critical.rolls.length, 1);
});

test("attacks store critical configuration through actor normalization", async () => {
  let updated = null;
  const actor = {
    isOwner: false,
    system: {
      toObject: () => ({ attacks: [] })
    },
    update: async update => {
      updated = update;
    }
  };
  await addAttack(actor, {
    name: "Test",
    critEnabled: true,
    critMode: "addDamage",
    critDamage: "1d6",
    critEffects: [{
      category: "onHit",
      target: "event.targetStress",
      value: 2,
      attackType: "melee"
    }]
  });
  const attack = updated["system.attacks"][0];
  assert.equal(attack.critEnabled, true);
  assert.equal(attack.critMode, "addDamage");
  assert.equal(attack.critDamage, "1d6");
  assert.deepEqual(attack.critEffects, [{
    category: "onHit",
    target: "event.targetStress",
    value: 2,
    attackType: "melee"
  }]);
});

test("attack data exposes its critical configuration to the roll dialog", () => {
  const data = customAttackData({
    id: "attack-1",
    name: "Test",
    specialParameter: "str",
    specialSkill: "",
    damage: "1d6",
    critEnabled: true,
    critMode: "addDamage",
    critDamage: "1d6",
    critEffects: [{
      category: "onHit",
      target: "event.targetStress",
      value: 2,
      attackType: "melee"
    }]
  }, {
    system: {
      skills: [],
      customResources: []
    }
  });
  assert.equal(data.crit.enabled, true);
  assert.equal(data.crit.mode, "addDamage");
  assert.equal(data.crit.damage, "1d6");
  assert.deepEqual(data.crit.effects, [{
    category: "onHit",
    target: "event.targetStress",
    value: 2,
    attackType: "melee"
  }]);
});
