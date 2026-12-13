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