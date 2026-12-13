import test from "node:test";
import assert from "node:assert/strict";
import {
  handleBattlefieldMoveQuery,
  moveTokensInBattlefieldForUser
} from "../scripts/services/battlefield.mjs";

const token = {
  id: "token-1",
  testUserPermission: () => false,
  actor: {}
};

globalThis.game = {
  user: { isGM: false },
  users: { activeGM: null },
  scenes: {
    get: id => id === "scene-1"
      ? {
        id: "scene-1",
        getFlag: () => null,
        tokens: { get: tokenId => tokenId === token.id ? token : null }
      }
      : null
  }
};

test("players cannot move battlefield tokens they do not own", async () => {
  await assert.rejects(
    () => handleBattlefieldMoveQuery(
      { sceneId: "scene-1", tokenIds: [token.id], direction: "right" },
      { user: { isGM: false } }
    ),
    error => error.code === "battlefieldMoveDenied"
  );
});

test("battlefield movement requires an active GM for players", async () => {
  token.testUserPermission = () => true;
  await assert.rejects(
    () => moveTokensInBattlefieldForUser(
      { id: "scene-1", tokens: { get: () => token } },
      [token.id],
      "right"
    ),
    error => error.code === "noActiveGM"
  );
});

test("invalid battlefield arrow directions are rejected", async () => {
  await assert.rejects(
    () => moveTokensInBattlefieldForUser(
      { id: "scene-1", tokens: { get: () => token } },
      [token.id],
      "up"
    ),
    error => error.code === "invalidBattlefieldMove"
  );
});

test("concurrent battlefield moves serialize and preserve both movements", async () => {
  globalThis.game.user = { isGM: true };
  let combatAccessed = false;
  Object.defineProperty(globalThis.game, "combats", {
    configurable: true,
    get() {
      combatAccessed = true;
      return undefined;
    }
  });

  const tokens = new Map([
    ["token-1", { id: "token-1" }],
    ["token-2", { id: "token-2" }]
  ]);
  let flag = {
    active: true,
    initialized: true,
    showAllNonce: 0,
    combatId: null,
    combatCreated: false,
    position: null,
    pinned: false,
    canvasPosition: null,
    slots: {
      notInBattle: [],
      cqb: ["token-1", "token-2"],
      close: [],
      normal: [],
      far: []
    }
  };
  const scene = {
    id: "scene-1",
    tokens: { get: id => tokens.get(id) ?? null },
    getFlag: () => JSON.parse(JSON.stringify(flag)),
    setFlag: async (_scope, _key, next) => {
      await new Promise(resolve => setTimeout(resolve, 1));
      flag = JSON.parse(JSON.stringify(next));
    }
  };

  await Promise.all([
    moveTokensInBattlefieldForUser(scene, ["token-1"], "right"),
    moveTokensInBattlefieldForUser(scene, ["token-2"], "right")
  ]);
  assert.deepEqual(flag.slots.cqb, []);
  assert.deepEqual(flag.slots.close, ["token-1", "token-2"]);
  assert.equal(combatAccessed, false);
});
