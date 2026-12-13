import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ACTOR_TYPES,
  LINKED_ACTOR_TYPES,
  NPC_ACTOR_TYPES,
  actorTokensAreLinked,
  isNpcActorType,
  isYausActorType
} from "../scripts/config.mjs";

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

test("the manifest exposes the Unnamed NPC actor type", () => {
  const root = path.resolve(import.meta.dirname, "..");
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "system.json"), "utf8"));
  assert.ok(manifest.documentTypes.Actor.unnamedNpc);
});
