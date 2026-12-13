import test from "node:test";
import assert from "node:assert/strict";

globalThis.game = {
  settings: {
    get: () => false
  },
  i18n: {
    localize: key => key
  }
};
globalThis.CONST = {
  ACTIVE_EFFECT_SHOW_ICON: { ALWAYS: 2 }
};

const {
  dodgingDefenseBonus,
  defaultSkillDefinitions,
  normalizeDefaultSkills,
  weaponDefaultSkill
} = await import("../scripts/rules/default-skills.mjs");
const { collectSkillEffectTotals } = await import("../scripts/rules/effects.mjs");
const { desiredTokenIcons } = await import("../scripts/services/token-icons.mjs");

const defaults = [{
  id: "default-dodge",
  name: "Dodge",
  weaponDefault: "dodge"
}];

test("the Dodge weapon-default option is preserved and inferred", () => {
  const kept = normalizeDefaultSkills([{
    id: "default-dodge",
    name: "Dodge",
    weaponDefault: "dodge"
  }]);
  assert.equal(kept[0].weaponDefault, "dodge");

  const inferred = normalizeDefaultSkills([{
    id: "custom-dodge",
    name: "Dodge"
  }]);
  assert.equal(inferred[0].weaponDefault, "dodge");
});

test("the designated Dodge skill is resolved by id or name", () => {
  assert.equal(weaponDefaultSkill([
    { id: "default-dodge", name: "Renamed", level: 3 }
  ], defaults, "dodge").level, 3);
  assert.equal(weaponDefaultSkill([
    { id: "other", name: "Dodge", level: 4 }
  ], defaults, "dodge").level, 4);
  assert.equal(weaponDefaultSkill([], defaults, "dodge"), null);
  assert.equal(weaponDefaultSkill([], [{ id: "x", name: "X" }], "dodge"), null);
});

test("the Dodge status adds the designated skill level to Defense", () => {
  const skills = [{ id: "default-dodge", name: "Renamed", level: 3 }];
  assert.equal(dodgingDefenseBonus(true, skills, defaults), 3);
  assert.equal(dodgingDefenseBonus(false, skills, defaults), 0);
  assert.equal(dodgingDefenseBonus(true, [], defaults), 0);
});

test("Acrobatics is the default skill for Dodge Defense", () => {
  const skills = [{ id: "default-acrobatics", name: "Acrobatics", level: 3 }];
  assert.equal(
    dodgingDefenseBonus(true, skills, defaultSkillDefinitions()),
    3
  );
});

test("renaming a base Dodge skill keeps its Defense bonus", () => {
  const skills = [{ id: "default-dodge", name: "Gymnastics", level: 4 }];
  assert.equal(dodgingDefenseBonus(true, skills, defaults), 4);
});

test("Dodge Defense uses effective levels, stored-level scaling, and limits", () => {
  const skills = [{
    id: "default-dodge",
    name: "Dodge",
    level: 2,
    effects: [{
      category: "skill",
      target: "skill.default-dodge",
      value: 1,
      perLevel: true
    }]
  }];
  const features = [{
    effects: [
      { category: "skill", target: "skill.default-dodge", value: 1 },
      {
        category: "skill",
        target: "skill.default-dodge",
        value: 4,
        mode: "limitMax"
      }
    ]
  }];
  const skillEffects = collectSkillEffectTotals({ skills, features });
  assert.equal(dodgingDefenseBonus(true, skills, defaults, skillEffects), 4);
  assert.equal(dodgingDefenseBonus(false, skills, defaults, skillEffects), 0);
});

test("Dodge Defense caps an unbounded effective level", () => {
  const skills = [{ id: "default-dodge", name: "Dodge", level: 2 }];
  const features = [{
    effects: [{ category: "skill", target: "skill.default-dodge", value: 10 }]
  }];
  const skillEffects = collectSkillEffectTotals({ skills, features });
  assert.equal(dodgingDefenseBonus(true, skills, defaults, skillEffects), 6);
});

test("dodging adds a shield status icon to the token", () => {
  const actor = {
    system: {
      features: [],
      dodging: true
    }
  };
  const desired = desiredTokenIcons(actor);
  assert.ok(desired.has("dodging"));
  assert.equal(desired.get("dodging").name, "YAUS.Status.Dodging");
  assert.equal(desired.get("dodging").img, "icons/svg/shield.svg");
  assert.equal(desired.get("dodging").flags.yaus.tokenIconKey, "dodging");

  const idle = desiredTokenIcons({
    system: {
      features: [],
      dodging: false
    }
  });
  assert.equal(idle.has("dodging"), false);
});
