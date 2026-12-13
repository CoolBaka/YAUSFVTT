import test from "node:test";
import assert from "node:assert/strict";
import { addMissingDefaultSkillsToActors } from "../scripts/services/skill-admin.mjs";

const defaults = [
  { id: "default-acrobatics", name: "Acrobatics", professional: false, effects: [] },
  { id: "default-stealth", name: "Stealth", professional: false, effects: [] },
  { id: "default-melee", name: "Melee", professional: false, effects: [] }
];

function actor(type, skills) {
  return {
    type,
    id: `${type}-${skills.length}`,
    system: {
      toObject: () => ({ skills: structuredClone(skills) })
    }
  };
}

test("missing default skills are added only where absent", async () => {
  const character = actor("character", [
    { id: "default-acrobatics", name: "Acrobatics", level: 2 },
    { id: "custom-stealth", name: "Stealth", level: 1 }
  ]);
  const npc = actor("npc", [
    { id: "default-acrobatics", name: "Acrobatics", level: 0 },
    { id: "default-stealth", name: "Stealth", level: 0 },
    { id: "default-melee", name: "Melee", level: 0 }
  ]);
  const updates = [];
  globalThis.game = {
    user: { isGM: true },
    settings: { get: () => defaults },
    actors: [character, npc]
  };
  globalThis.Actor = {
    updateDocuments: async entries => updates.push(...entries)
  };

  const result = await addMissingDefaultSkillsToActors("character");

  assert.deepEqual(result, { actors: 1, skills: 1 });
  assert.equal(updates.length, 1);
  assert.equal(updates[0]._id, character.id);
  assert.deepEqual(
    updates[0]["system.skills"].map(skill => skill.id),
    ["default-acrobatics", "custom-stealth", "default-melee"]
  );
  assert.equal(updates[0]["system.skills"][2].level, 0);
  assert.equal(updates[0]["system.skills"][2].default, true);
});

test("NPC bulk default skills include unnamed NPCs", async () => {
  const npc = actor("npc", []);
  const unnamed = actor("unnamedNpc", []);
  const updates = [];
  globalThis.game = {
    user: { isGM: true },
    settings: { get: () => defaults },
    actors: [npc, unnamed]
  };
  globalThis.Actor = {
    updateDocuments: async entries => updates.push(...entries)
  };

  const result = await addMissingDefaultSkillsToActors("npc");
  assert.deepEqual(result, { actors: 2, skills: defaults.length * 2 });
  assert.deepEqual(updates.map(entry => entry._id).sort(), [npc.id, unnamed.id].sort());
});

test("no update is made when every default skill is present", async () => {
  const npc = actor("npc", defaults.map(skill => ({
    id: skill.id,
    name: skill.name,
    level: 0
  })));
  const updates = [];
  globalThis.game = {
    user: { isGM: true },
    settings: { get: () => defaults },
    actors: [npc]
  };
  globalThis.Actor = {
    updateDocuments: async entries => updates.push(...entries)
  };

  const result = await addMissingDefaultSkillsToActors("npc");
  assert.deepEqual(result, { actors: 0, skills: 0 });
  assert.deepEqual(updates, []);
});
