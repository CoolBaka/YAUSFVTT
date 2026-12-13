import test from "node:test";
import assert from "node:assert/strict";
import {
  forceInheritTokenNames,
  inheritedTokenName
} from "../scripts/services/token-names.mjs";

let actorUpdates = [];

globalThis.Actor = {
  updateDocuments: async entries => actorUpdates.push(...entries)
};

globalThis.game = {
  user: { isGM: true },
  actors: [],
  scenes: []
};

function actor(id, type, name, prototypeName) {
  return {
    id,
    type,
    name,
    prototypeToken: { name: prototypeName }
  };
}

function scene(tokens) {
  const updates = [];
  return {
    tokens,
    updates,
    updateEmbeddedDocuments: async (documentName, entries) => {
      updates.push({ documentName, entries });
    }
  };
}

function reset(actors = [], scenes = []) {
  actorUpdates = [];
  globalThis.game.actors = actors;
  globalThis.game.scenes = scenes;
  globalThis.game.user.isGM = true;
}

test("token names inherit and trim the actor sheet name", () => {
  assert.equal(inheritedTokenName({ name: "  Goblin  " }), "Goblin");
  assert.equal(inheritedTokenName({}), "");
});

test("NPC token names include Unnamed NPCs and placed tokens", async () => {
  const npc = actor("npc-1", "npc", "Goblin", "Old Name");
  const unnamed = actor("npc-2", "unnamedNpc", "Bandit", "Bandit");
  const character = actor("character-1", "character", "Hero", "Hero");
  const tokenScene = scene([
    { id: "token-1", actorId: "npc-1", name: "Old Name" },
    { id: "token-2", actorId: "npc-2", name: "Bandit" },
    { id: "token-3", actorId: "character-1", name: "Hero" },
    { id: "token-4", actorId: "npc-1", name: "Goblin" }
  ]);
  reset([npc, unnamed, character], [tokenScene]);

  const result = await forceInheritTokenNames("npc");

  assert.deepEqual(result, { actors: 2, tokens: 1 });
  assert.deepEqual(actorUpdates, [
    { _id: "npc-1", "prototypeToken.name": "Goblin" }
  ]);
  assert.deepEqual(tokenScene.updates, [{
    documentName: "Token",
    entries: [{ _id: "token-1", name: "Goblin" }]
  }]);
});

test("character token names are forced across placed tokens", async () => {
  const character = actor("character-1", "character", "Hero", "Hero Token");
  const npc = actor("npc-1", "npc", "Goblin", "Old Name");
  const tokenScene = scene([
    { id: "token-1", actorId: "character-1", name: "Hero Token" },
    { id: "token-2", actorId: "npc-1", name: "Old Name" }
  ]);
  reset([character, npc], [tokenScene]);

  const result = await forceInheritTokenNames("character");

  assert.deepEqual(result, { actors: 1, tokens: 1 });
  assert.deepEqual(actorUpdates, [
    { _id: "character-1", "prototypeToken.name": "Hero" }
  ]);
  assert.deepEqual(tokenScene.updates, [{
    documentName: "Token",
    entries: [{ _id: "token-1", name: "Hero" }]
  }]);
});

test("token name forcing reports no matching actors", async () => {
  const character = actor("character-1", "character", "Hero", "Hero");
  reset([character], []);

  const result = await forceInheritTokenNames("npc");

  assert.deepEqual(result, { actors: 0, tokens: 0 });
  assert.deepEqual(actorUpdates, []);
});

test("only GM can force token names", async () => {
  reset([]);
  globalThis.game.user.isGM = false;
  try {
    await assert.rejects(
      () => forceInheritTokenNames("npc"),
      error => error.code === "gmOnly"
    );
  } finally {
    globalThis.game.user.isGM = true;
  }
});
