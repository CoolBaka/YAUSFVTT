import test from "node:test";
import assert from "node:assert/strict";
import {
  decreaseParameter,
  decreaseSkill,
  deleteSkill,
  increaseParameter,
  increaseSkill,
  updateSkill
} from "../scripts/services/actor-advancement.mjs";
import { defaultParameterDefinitions } from "../scripts/rules/parameters.mjs";

const definitions = defaultParameterDefinitions();

globalThis.game = {
  user: { isGM: true },
  settings: {
    get: (_scope, key) => {
      if (key === "parameterDefinitions") return definitions;
      if (key === "advancementMultiplier") return 1;
      if (key === "parameterLimit") return 8;
      if (key === "professionalSkillLimit") return 2;
      return undefined;
    }
  },
  i18n: {
    localize: key => key,
    format: key => key
  }
};

globalThis.foundry = {
  utils: {
    getProperty: (object, path) => path
      .split(".")
      .reduce((value, key) => value?.[key], object),
    randomID: () => "random"
  }
};

function makeActor(type, {
  phase = "advancement",
  experience = 0,
  parameters = {},
  skills = []
} = {}) {
  const state = {
    parameters: {
      str: 1,
      agi: 1,
      will: 1,
      mind: 1,
      ...structuredClone(parameters)
    },
    skills: structuredClone(skills),
    features: [],
    equipment: [],
    experience,
    creation: {
      phase,
      parameterPoints: 0,
      skillPoints: 0
    }
  };
  const updates = [];
  const actor = {
    type,
    isOwner: true,
    system: {
      get parameters() { return state.parameters; },
      get skills() { return state.skills; },
      get features() { return state.features; },
      get equipment() { return state.equipment; },
      get experience() { return state.experience; },
      get creation() { return state.creation; },
      toObject: () => structuredClone(state)
    },
    update: async update => {
      updates.push(structuredClone(update));
      if (update["system.parameters"]) {
        state.parameters = structuredClone(update["system.parameters"]);
      }
      if (update["system.skills"]) {
        state.skills = structuredClone(update["system.skills"]);
      }
      if (update["system.experience"] !== undefined) {
        state.experience = update["system.experience"];
      }
    }
  };
  return { actor, state, updates };
}

function skill(overrides = {}) {
  return {
    id: "skill-1",
    name: "Skill",
    level: 0,
    professional: false,
    default: false,
    description: "",
    effects: [],
    ...overrides
  };
}

test("NPC parameters change freely with the +/- controls", async () => {
  for (const type of ["npc", "unnamedNpc"]) {
    const { actor, state, updates } = makeActor(type);
    await increaseParameter(actor, "str");
    assert.equal(state.parameters.str, 2);
    assert.equal(state.experience, 0);
    assert.equal(updates.some(update => "system.experience" in update), false);
    assert.equal(
      updates.some(update => Object.keys(update).some(key => key.startsWith("system.creation."))),
      false
    );

    await decreaseParameter(actor, "str");
    assert.equal(state.parameters.str, 1);
    assert.equal(state.experience, 0);
    assert.equal(updates.some(update => "system.experience" in update), false);
    assert.equal(
      updates.some(update => Object.keys(update).some(key => key.startsWith("system.creation."))),
      false
    );
  }
});

test("NPC skills change freely with the +/- controls", async () => {
  for (const type of ["npc", "unnamedNpc"]) {
    const { actor, state, updates } = makeActor(type, {
      skills: [skill()]
    });
    await increaseSkill(actor, "skill-1");
    assert.equal(state.skills[0].level, 1);
    assert.equal(state.experience, 0);
    assert.equal(updates.some(update => "system.experience" in update), false);

    await decreaseSkill(actor, "skill-1");
    assert.equal(state.skills[0].level, 0);
    assert.equal(state.experience, 0);
    assert.equal(updates.some(update => "system.experience" in update), false);
  }
});

test("NPC parameter and skill changes are free during creation", async () => {
  const { actor, state } = makeActor("npc", {
    phase: "creation",
    parameters: { str: 1 },
    skills: [skill()]
  });
  await increaseParameter(actor, "str");
  await increaseSkill(actor, "skill-1");
  assert.equal(state.parameters.str, 2);
  assert.equal(state.skills[0].level, 1);
  assert.equal(state.creation.parameterPoints, 0);
  assert.equal(state.creation.skillPoints, 0);
});

test("NPC skill edits and deletion do not adjust EXP", async () => {
  const { actor, state, updates } = makeActor("unnamedNpc", {
    skills: [skill({ level: 2 })]
  });
  await updateSkill(actor, "skill-1", { professional: true });
  assert.equal(state.skills[0].professional, true);
  assert.equal(state.experience, 0);

  await deleteSkill(actor, "skill-1");
  assert.equal(state.skills.length, 0);
  assert.equal(state.experience, 0);
  assert.equal(updates.some(update => "system.experience" in update), false);
});

test("player characters still spend EXP for advancement", async () => {
  const lucky = makeActor("character", { experience: 8 });
  await increaseParameter(lucky.actor, "str");
  assert.equal(lucky.state.parameters.str, 2);
  assert.equal(lucky.state.experience, 0);

  const broke = makeActor("character", { experience: 0 });
  await assert.rejects(
    () => increaseParameter(broke.actor, "str"),
    error => error.code === "insufficientFunds"
  );
});
