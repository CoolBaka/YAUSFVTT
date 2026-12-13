import test from "node:test";
import assert from "node:assert/strict";

const definitions = [
  {
    id: "str",
    kind: "base",
    label: "",
    abbreviation: "",
    max: 6,
    excludeFromNpc: false
  },
  {
    id: "agi",
    kind: "base",
    label: "",
    abbreviation: "",
    max: 6,
    excludeFromNpc: false
  }
];
const defaultSkills = [
  {
    id: "default-melee",
    name: "Melee",
    professional: false,
    weaponDefault: "melee",
    description: "",
    effects: []
  }
];
const stored = {
  skillsDisplay: "list",
  baseNpcAttack: {
    name: "Custom",
    parameterId: "str",
    skillId: "default-melee",
    damage: "0"
  }
};
const settingWrites = [];
let documentUpdates = [];

globalThis.foundry = {
  utils: {
    randomID: () => "random"
  }
};
globalThis.Roll = {
  validate: formula => ["0", "1d6", "4+2d6"].includes(formula)
};
globalThis.game = {
  user: { isGM: true },
  actors: [],
  settings: {
    get: (_scope, key) => {
      if (key === "parameterDefinitions") return definitions;
      if (key === "defaultSkills") return defaultSkills;
      if (key === "skillsDisplay") return stored.skillsDisplay;
      if (key === "baseNpcAttack") return stored.baseNpcAttack;
      return undefined;
    },
    set: async (_scope, key, value) => {
      settingWrites.push({ key, value });
      if (key === "baseNpcAttack") stored.baseNpcAttack = value;
      if (key === "skillsDisplay") stored.skillsDisplay = value;
    }
  }
};
globalThis.Actor = {
  updateDocuments: async updates => {
    documentUpdates = updates;
  }
};

const {
  applyBaseNpcAttackToAll,
  applyBaseNpcAttackToTypeChange,
  baseNpcAttackData,
  updatedBaseNpcAttacks
} = await import("../scripts/services/npc-attacks.mjs");
const { actorTypeChangeUpdate } = await import("../scripts/helpers/actor-type.mjs");
const {
  getActorSkillsDisplay,
  getBaseNpcAttack,
  getSkillsDisplay,
  normalizeBaseNpcAttack
} = await import("../scripts/settings.mjs");
const { saveBaseNpcAttackSettings } = await import(
  "../scripts/services/parameter-admin.mjs"
);
const { updateAttack } = await import("../scripts/services/actor-content.mjs");

function npc(id, type = "npc", attacks = []) {
  return {
    id,
    type,
    system: {
      toObject: () => ({
        attacks: attacks.map(attack => ({ ...attack }))
      })
    }
  };
}

test("skills display setting accepts only default and list", () => {
  assert.equal(getSkillsDisplay(), "list");
  stored.skillsDisplay = "something-else";
  assert.equal(getSkillsDisplay(), "default");
  stored.skillsDisplay = "list";
});

test("actor skills display overrides the world setting", () => {
  assert.equal(getActorSkillsDisplay({ system: { skillsDisplay: "default" } }), "default");
  assert.equal(getActorSkillsDisplay({ system: { skillsDisplay: "list" } }), "list");
  assert.equal(getActorSkillsDisplay({ system: { skillsDisplay: "global" } }), "list");
  assert.equal(getActorSkillsDisplay({ system: { skillsDisplay: "invalid" } }), "list");
  assert.equal(getActorSkillsDisplay(null), "list");
  stored.skillsDisplay = "default";
  assert.equal(getActorSkillsDisplay({ system: { skillsDisplay: "global" } }), "default");
  stored.skillsDisplay = "list";
});

test("base NPC attack normalizes invalid stored fields", () => {
  const normalized = normalizeBaseNpcAttack({
    name: " ",
    parameterId: "missing",
    skillId: "missing",
    damage: " "
  });
  assert.deepEqual(normalized, {
    name: "Custom",
    parameterId: "str",
    skillId: "default-melee",
    damage: "0"
  });
  assert.deepEqual(getBaseNpcAttack(), normalized);
});

test("base NPC attack data has natural attack defaults", () => {
  const attack = baseNpcAttackData();
  assert.equal(attack.id, "attack_random");
  assert.equal(attack.name, "Custom");
  assert.equal(attack.specialParameter, "str");
  assert.equal(attack.specialSkill, "default-melee");
  assert.equal(attack.damage, "0");
  assert.equal(attack.baseAttack, true);
  assert.equal(attack.rangeModifiers.close, 0);
  assert.equal(attack.rangeDisabled.close, false);
});

test("updating attacks adds one base attack and preserves existing attacks", () => {
  const attacks = [{
    id: "attack_custom",
    name: "Bite",
    baseAttack: false,
    description: "keep"
  }];
  const next = updatedBaseNpcAttacks(attacks, {
    name: "Claw",
    parameterId: "agi",
    skillId: "",
    damage: "1d6"
  });
  assert.equal(next.length, 2);
  assert.equal(next[0].name, "Bite");
  assert.equal(next[1].name, "Claw");
  assert.equal(next[1].baseAttack, true);
  assert.equal(next[1].specialParameter, "agi");
  assert.equal(next[1].specialSkill, "");
});

test("updating the base attack keeps its id and unrelated fields", () => {
  const attacks = [{
    id: "attack_natural",
    name: "Custom",
    description: "natural",
    attackBonus: 2,
    damage: "0",
    specialParameter: "str",
    specialSkill: "default-melee",
    baseAttack: true
  }];
  const next = updatedBaseNpcAttacks(attacks, {
    name: "Claw",
    parameterId: "agi",
    skillId: "",
    damage: "4+2d6"
  });
  assert.equal(next.length, 1);
  assert.equal(next[0].id, "attack_natural");
  assert.equal(next[0].name, "Claw");
  assert.equal(next[0].description, "natural");
  assert.equal(next[0].attackBonus, 2);
  assert.equal(next[0].damage, "4+2d6");
  assert.equal(updatedBaseNpcAttacks(next, {
    name: "Claw",
    parameterId: "agi",
    skillId: "",
    damage: "4+2d6"
  }), null);
});

test("applying the base attack updates all NPC types only", async () => {
  globalThis.game.actors = [
    npc("npc-add", "npc", []),
    npc("npc-update", "unnamedNpc", [{
      id: "attack_old",
      name: "Old",
      damage: "0",
      specialParameter: "str",
      specialSkill: "default-melee",
      baseAttack: true
    }]),
    npc("npc-current", "npc", [{
      id: "attack_current",
      name: "Custom",
      damage: "0",
      specialParameter: "str",
      specialSkill: "default-melee",
      baseAttack: true
    }]),
    npc("character", "character", [])
  ];
  documentUpdates = [];
  const result = await applyBaseNpcAttackToAll({
    name: "Custom",
    parameterId: "str",
    skillId: "default-melee",
    damage: "0"
  });
  assert.deepEqual(result, { actors: 2, added: 1, updated: 1 });
  assert.deepEqual(documentUpdates.map(update => update._id), ["npc-add", "npc-update"]);
  assert.equal(documentUpdates[0]["system.attacks"].length, 1);
  assert.equal(documentUpdates[1]["system.attacks"][0].id, "attack_old");
});

test("saving base attack settings validates names and formulas", async () => {
  settingWrites.length = 0;
  const saved = await saveBaseNpcAttackSettings({
    name: "Claw",
    parameterId: "agi",
    skillId: "",
    damage: "4+2d6"
  });
  assert.deepEqual(saved, {
    name: "Claw",
    parameterId: "agi",
    skillId: "",
    damage: "4+2d6"
  });
  assert.equal(settingWrites.at(-1).key, "baseNpcAttack");
  await assert.rejects(
    () => saveBaseNpcAttackSettings({ name: " ", parameterId: "str", skillId: "", damage: "0" }),
    error => error.code === "missingAttackName"
  );
  await assert.rejects(
    () => saveBaseNpcAttackSettings({ name: "Claw", parameterId: "str", skillId: "", damage: "bad" }),
    error => error.code === "invalidFormula"
  );
});

test("editing an attack keeps its base attack marker", async () => {
  let updated = null;
  const actor = {
    isOwner: false,
    system: {
      toObject: () => ({
        attacks: [{
          id: "attack_base",
          name: "Custom",
          description: "",
          attackBonus: 0,
          damage: "0",
          specialParameter: "str",
          specialSkill: "default-melee",
          resourceId: "",
          resourceCost: 0,
          rangeEnabled: false,
          defaultRange: "normal",
          rangeModifiers: { cqb: 0, close: 0, normal: 0, far: 0 },
          rangeDisabled: { cqb: false, close: false, normal: false, far: false },
          baseAttack: true
        }]
      })
    },
    update: async update => {
      updated = update;
    }
  };
  await updateAttack(actor, "attack_base", { name: "Claw", damage: "1d6" });
  assert.equal(updated["system.attacks"][0].name, "Claw");
  assert.equal(updated["system.attacks"][0].damage, "1d6");
  assert.equal(updated["system.attacks"][0].baseAttack, true);
});

test("converting to an NPC adds the base attack without duplicating other attacks", () => {
  const settings = {
    name: "Custom",
    parameterId: "str",
    skillId: "default-melee",
    damage: "0"
  };
  const bite = {
    id: "attack_bite",
    name: "Bite",
    damage: "1d4",
    specialParameter: "agi",
    specialSkill: "",
    baseAttack: false
  };
  const update = actorTypeChangeUpdate({
    type: "character",
    system: { toObject: () => ({ attacks: [bite] }) }
  }, "npc");
  applyBaseNpcAttackToTypeChange(update, settings);
  assert.equal(update.system.attacks.length, 2);
  assert.equal(update.system.attacks[0].name, "Bite");
  assert.equal(update.system.attacks[1].name, "Custom");
  assert.equal(update.system.attacks[1].baseAttack, true);
});

test("conversion reuses an existing matching attack instead of duplicating it", () => {
  const settings = {
    name: "Custom",
    parameterId: "str",
    skillId: "default-melee",
    damage: "0"
  };
  const legacy = {
    id: "attack_legacy",
    name: "Custom",
    damage: "0",
    specialParameter: "str",
    specialSkill: "default-melee"
  };
  const update = actorTypeChangeUpdate({
    type: "character",
    system: { toObject: () => ({ attacks: [legacy] }) }
  }, "unnamedNpc");
  applyBaseNpcAttackToTypeChange(update, settings);
  assert.equal(update.system.attacks.length, 1);
  assert.equal(update.system.attacks[0].id, "attack_legacy");
  assert.equal(update.system.attacks[0].baseAttack, true);
});

test("conversion to a character does not add a base attack", () => {
  const update = actorTypeChangeUpdate({
    type: "npc",
    system: { toObject: () => ({ attacks: [] }) }
  }, "character");
  applyBaseNpcAttackToTypeChange(update, {
    name: "Custom",
    parameterId: "str",
    skillId: "default-melee",
    damage: "0"
  });
  assert.deepEqual(update.system.attacks, []);
});
