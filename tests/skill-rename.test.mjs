import test from "node:test";
import assert from "node:assert/strict";
import { renameDefaultSkill } from "../scripts/services/actor-advancement.mjs";
import { renameDefaultSkillsOnActors } from "../scripts/services/skill-admin.mjs";
import { missingDefaultSkills } from "../scripts/rules/default-skills.mjs";

const defaults = [
  { id: "default-acrobatics", name: "Gymnastics", professional: false, effects: [] },
  { id: "default-melee", name: "Melee", professional: false, effects: [] }
];

const actors = [];
let updates = [];

function makeActor(type, skills) {
  let state = structuredClone(skills);
  const actor = {
    id: `${type}-${actors.length}`,
    type,
    isOwner: true,
    system: {
      toObject: () => structuredClone({ skills: state })
    },
    update: async update => {
      if (update["system.skills"]) {
        state = structuredClone(update["system.skills"]);
      }
    }
  };
  actors.push(actor);
  return { actor, skills: () => state };
}

globalThis.game = {
  user: { isGM: true },
  settings: { get: () => defaults },
  actors,
  i18n: {
    localize: key => key,
    format: key => key
  }
};

globalThis.Actor = {
  updateDocuments: async entries => {
    updates.push(...entries);
    for (const entry of entries) {
      const target = actors.find(actor => actor.id === entry._id);
      if (target) await target.update(entry);
    }
  }
};

test("GM can rename one base skill on one actor sheet", async () => {
  const effect = {
    category: "stat",
    target: "stat.healthMax",
    value: 2,
    perLevel: true
  };
  const { actor, skills } = makeActor("character", [
    {
      id: "default-acrobatics",
      name: "Acrobatics",
      level: 2,
      professional: true,
      default: true,
      description: "Original",
      effects: [effect]
    },
    { id: "default-melee", name: "Melee", level: 1, default: true, effects: [] }
  ]);

  const changed = await renameDefaultSkill(actor, "default-acrobatics", "Gymnastics");

  assert.equal(changed, true);
  assert.equal(skills()[0].name, "Gymnastics");
  assert.equal(skills()[0].id, "default-acrobatics");
  assert.equal(skills()[0].level, 2);
  assert.equal(skills()[0].professional, true);
  assert.equal(skills()[0].description, "Original");
  assert.deepEqual(skills()[0].effects, [effect]);
  assert.equal(skills()[1].name, "Melee");
});

test("renaming a base skill keeps its default-skill identity", () => {
  const renamed = [{ id: "default-acrobatics", name: "Gymnastics" }];
  assert.deepEqual(missingDefaultSkills(renamed, [
    { id: "default-acrobatics", name: "Acrobatics" }
  ]), []);
});

test("only GM can rename a base skill", async () => {
  const { actor } = makeActor("character", [
    { id: "default-acrobatics", name: "Acrobatics", level: 0, default: true }
  ]);
  globalThis.game.user = { isGM: false };
  try {
    await assert.rejects(
      () => renameDefaultSkill(actor, "default-acrobatics", "Gymnastics"),
      error => error.code === "gmOnly"
    );
  } finally {
    globalThis.game.user = { isGM: true };
  }
});

test("the per-sheet rename action rejects non-base skills", async () => {
  const { actor } = makeActor("character", [
    { id: "custom-skill", name: "Custom", level: 0, default: false }
  ]);
  await assert.rejects(
    () => renameDefaultSkill(actor, "custom-skill", "Renamed"),
    error => error.code === "notDefaultSkill"
  );
});

test("GM can apply current base-skill names to every actor type", async () => {
  updates = [];
  const character = makeActor("character", [
    {
      id: "default-acrobatics",
      name: "Acrobatics",
      level: 3,
      default: true,
      effects: [{ category: "stat", target: "stat.healthMax", value: 1 }]
    },
    { id: "custom-skill", name: "Custom", level: 1, default: false },
    { id: "default-melee", name: "Melee", level: 2, default: true }
  ]);
  const npc = makeActor("npc", [
    { id: "default-acrobatics", name: "Old Acrobatics", level: 0, default: true }
  ]);
  const unnamed = makeActor("unnamedNpc", [
    { id: "default-acrobatics", name: "Gymnastics", level: 1, default: true }
  ]);
  globalThis.game.actors = [
    character.actor,
    npc.actor,
    unnamed.actor
  ];

  const result = await renameDefaultSkillsOnActors();

  assert.deepEqual(result, { actors: 2, skills: 2 });
  assert.deepEqual(
    updates.map(entry => entry._id).sort(),
    [character.actor.id, npc.actor.id].sort()
  );
  assert.equal(character.skills()[0].name, "Gymnastics");
  assert.equal(character.skills()[0].id, "default-acrobatics");
  assert.equal(character.skills()[0].level, 3);
  assert.deepEqual(
    character.skills()[0].effects,
    [{ category: "stat", target: "stat.healthMax", value: 1 }]
  );
  assert.equal(character.skills()[1].name, "Custom");
  assert.equal(character.skills()[2].name, "Melee");
  assert.equal(npc.skills()[0].name, "Gymnastics");
  assert.equal(unnamed.skills()[0].name, "Gymnastics");

  updates = [];
  const again = await renameDefaultSkillsOnActors();
  assert.deepEqual(again, { actors: 0, skills: 0 });
  assert.deepEqual(updates, []);
});

test("only GM can mass-rename base skills", async () => {
  globalThis.game.user = { isGM: false };
  try {
    await assert.rejects(
      () => renameDefaultSkillsOnActors(),
      error => error.code === "gmOnly"
    );
  } finally {
    globalThis.game.user = { isGM: true };
  }
});
