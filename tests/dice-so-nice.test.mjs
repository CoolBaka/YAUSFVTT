import test from "node:test";
import assert from "node:assert/strict";
import {
  animateDiceSoNiceRoll,
  animateDiceSoNiceRolls,
  diceSoNiceEnabled,
  diceSoNiceWhisperUsers,
  orderDiceSoNiceRolls
} from "../scripts/services/dice-so-nice.mjs";

function fakeGame({ active = true, api = true } = {}) {
  const calls = [];
  const dice3d = api
    ? {
      showForRoll: async (...args) => {
        calls.push(args);
        return true;
      }
    }
    : null;
  return {
    calls,
    gameRef: {
      dice3d,
      user: { id: "roller" },
      modules: new Map([["dice-so-nice", { active }]])
    }
  };
}

test("Dice So Nice is only enabled when the module and API are available", () => {
  const active = fakeGame();
  assert.equal(diceSoNiceEnabled(active.gameRef), true);

  const inactive = fakeGame({ active: false });
  assert.equal(diceSoNiceEnabled(inactive.gameRef), false);

  const missingApi = fakeGame({ api: false });
  assert.equal(diceSoNiceEnabled(missingApi.gameRef), false);

  assert.equal(diceSoNiceEnabled(null), false);
});

test("whisper lists are converted to user ids and empty lists stay public", () => {
  assert.equal(diceSoNiceWhisperUsers(undefined), null);
  assert.equal(diceSoNiceWhisperUsers([]), null);
  assert.deepEqual(
    diceSoNiceWhisperUsers([{ id: "one" }, "two"]),
    ["one", "two"]
  );
});

test("attack and damage rolls animate in order", () => {
  const attack = { options: {} };
  const damage = { options: {} };
  orderDiceSoNiceRolls([attack, null, damage]);
  assert.equal(attack.options.rollOrder, 1);
  assert.equal(damage.options.rollOrder, 2);

  const single = { options: {} };
  orderDiceSoNiceRolls([single]);
  assert.equal(single.options.rollOrder, undefined);
});

test("showForRoll receives the full visibility and speaker data", async () => {
  const { calls, gameRef } = fakeGame();
  const roll = { formula: "2d6" };
  const speaker = { actor: "actor-id" };
  const shown = await animateDiceSoNiceRoll(roll, {
    gameRef,
    whisper: [{ id: "one" }, "two"],
    blind: true,
    messageId: "message-id",
    speaker,
    ghost: true,
    secret: false
  });

  assert.equal(shown, true);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], [
    roll,
    gameRef.user,
    true,
    ["one", "two"],
    true,
    "message-id",
    speaker,
    { ghost: true, secret: false }
  ]);
});

test("a missing module or a rejected animation falls back to the chat flow", async () => {
  const { calls, gameRef } = fakeGame({ active: false });
  const roll = { formula: "2d6" };
  assert.equal(await animateDiceSoNiceRoll(roll, { gameRef }), false);
  assert.equal(calls.length, 0);

  const originalWarn = console.warn;
  console.warn = () => {};
  try {
    const broken = fakeGame();
    broken.gameRef.dice3d.showForRoll = async () => {
      throw new Error("animation failed");
    };
    assert.equal(await animateDiceSoNiceRoll(roll, { gameRef: broken.gameRef }), false);
  } finally {
    console.warn = originalWarn;
  }
});

test("several rolls are animated one after another", async () => {
  const { calls, gameRef } = fakeGame();
  const first = { formula: "2d6" };
  const second = { formula: "1d6" };
  const shown = await animateDiceSoNiceRolls([first, null, second], { gameRef });

  assert.equal(shown, true);
  assert.deepEqual(calls.map(call => call[0]), [first, second]);
});
