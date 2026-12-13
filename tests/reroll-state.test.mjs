import test from "node:test";
import assert from "node:assert/strict";
import { rerollRollMessage } from "../scripts/services/rolls.mjs";

const definitions = [{
  id: "str",
  kind: "base",
  label: "",
  abbreviation: "",
  max: 6,
  excludeFromNpc: false
}];

globalThis.game = {
  user: { isGM: true },
  settings: { get: () => definitions },
  i18n: {
    localize: key => key,
    format: key => key
  }
};

const actor = {
  isOwner: true
};

function messageWithState(status) {
  return {
    flags: {
      yaus: {
        roll: {
          parameterId: "str",
          rerollState: { status }
        }
      }
    },
    async update() {}
  };
}

test("a failed reroll locks further rerolls", async () => {
  await assert.rejects(
    () => rerollRollMessage(messageWithState("failed"), actor, {}),
    /rerollBlocked/
  );
});

test("an in-progress reroll locks concurrent rerolls", async () => {
  await assert.rejects(
    () => rerollRollMessage(messageWithState("rolling"), actor, {}),
    /rerollBlocked/
  );
});

test("a pending damage application locks rerolls", async () => {
  await assert.rejects(
    () => rerollRollMessage(messageWithState("applying"), actor, {}),
    error => error.code === "messageBusy"
  );
});
