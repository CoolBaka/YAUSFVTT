import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ACTOR_TYPES,
  LINKED_ACTOR_TYPES,
  NPC_ACTOR_TYPES,
  OBSERVER_SHEET_TABS,
  actorTokensAreLinked,
  isNpcActorType,
  isYausActorType
} from "../scripts/config.mjs";
import { actorTypeChangeUpdate } from "../scripts/helpers/actor-type.mjs";

function mockActor(type, npc = null) {
  const source = {
    parameters: { str: 2 },
    resources: { health: { value: 5 } },
    ...(npc ? { npc: { ...npc } } : {})
  };
  return {
    type,
    system: { toObject: () => source }
  };
}

test("unnamed NPCs use the NPC data model and features", () => {
  assert.ok(ACTOR_TYPES.includes("unnamedNpc"));
  assert.ok(NPC_ACTOR_TYPES.includes("unnamedNpc"));
  assert.equal(isYausActorType("unnamedNpc"), true);
  assert.equal(isNpcActorType("unnamedNpc"), true);
});

test("unnamed NPC tokens are unlinked by default while NPCs stay linked", () => {
  assert.equal(actorTokensAreLinked("character"), true);
  assert.equal(actorTokensAreLinked("npc"), true);
  assert.equal(actorTokensAreLinked("unnamedNpc"), false);
  assert.deepEqual(LINKED_ACTOR_TYPES, ["character", "npc"]);
});

test("observers can browse the read-only sheet tabs", () => {
  assert.deepEqual([...OBSERVER_SHEET_TABS], [
    "main",
    "inventory",
    "resources",
    "biography"
  ]);
  assert.equal(OBSERVER_SHEET_TABS.includes("settings"), false);
});

test("changing a character into an NPC preserves shared data and adds NPC defaults", () => {
  const actor = mockActor("character");
  const update = actorTypeChangeUpdate(actor, "npc");
  assert.equal(update.type, "npc");
  assert.deepEqual(update.system.parameters, { str: 2 });
  assert.deepEqual(update.system.npc, {
    randomPreset: "normal",
    randomConfirmed: false,
    boss: false
  });
  assert.deepEqual(update.prototypeToken, { actorLink: true });
  assert.equal("npc" in actor.system.toObject(), false);
});

test("changing an NPC into an unnamed NPC keeps NPC fields and unlinks tokens", () => {
  const actor = mockActor("npc", {
    randomPreset: "strong",
    randomConfirmed: true,
    boss: true
  });
  const update = actorTypeChangeUpdate(actor, "unnamedNpc");
  assert.equal(update.type, "unnamedNpc");
  assert.deepEqual(update.system.npc, {
    randomPreset: "strong",
    randomConfirmed: true,
    boss: true
  });
  assert.deepEqual(update.prototypeToken, { actorLink: false });
});

test("changing an NPC into a character removes NPC-only fields", () => {
  const actor = mockActor("npc", {
    randomPreset: "weak",
    randomConfirmed: true,
    boss: false
  });
  const update = actorTypeChangeUpdate(actor, "character");
  assert.equal(update.type, "character");
  assert.equal("npc" in update.system, false);
  assert.deepEqual(update.prototypeToken, { actorLink: true });
  assert.equal("npc" in actor.system.toObject(), true);
});

test("actor type changes ignore unknown and unchanged types", () => {
  const actor = mockActor("character");
  assert.equal(actorTypeChangeUpdate(actor, "character"), null);
  assert.equal(actorTypeChangeUpdate(actor, "vehicle"), null);
  assert.equal(actorTypeChangeUpdate(null, "npc"), null);
});

test("the manifest exposes the Unnamed NPC actor type", () => {
  const root = path.resolve(import.meta.dirname, "..");
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "system.json"), "utf8"));
  assert.ok(manifest.documentTypes.Actor.unnamedNpc);
});
