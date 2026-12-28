import test from "node:test";
import assert from "node:assert/strict";
import { executeRoll, rerollRollMessage } from "../scripts/services/rolls.mjs";
import { rollClearDice, rollJustD6 } from "../scripts/services/quick-rolls.mjs";
import { postResourceSpendMessage } from "../scripts/services/resources.mjs";

// Stub the v14 boundary. Exercise YAUS's actual card creation and re-roll paths.
const audiences = {
  public: { whisper: [], blind: false },
  self: { whisper: ["player"], blind: false },
  gm: { whisper: ["gm"], blind: false },
  blind: { whisper: ["gm"], blind: true }
};
let selected;
const messages = [];
globalThis.game = {
  user: { id: "player", isGM: false },
  settings: { get: () => undefined },
  i18n: { localize: key => key, format: key => key }
};
globalThis.CONST = { CHAT_MESSAGE_STYLES: { IC: 2 } };
globalThis.ChatMessage = {
  getSpeaker: ({ actor }) => ({ actor: actor.id }),
  applyMode: (data, mode = selected) => ({ ...data, ...audiences[mode] }),
  create: async data => {
    messages.push(data);
    return data;
  }
};
globalThis.Roll = class {
  static validate(formula) { return Boolean(formula); }
  constructor(formula) { this.formula = formula; }
  async evaluate() {
    // A user could switch back to public while manual dice input is open.
    selected = "public";
    const faces = this.formula === "2d6" ? [3, 4] : [3];
    this.dice = [{ results: faces.map(result => ({ result, active: true })) }];
    this.total = faces.reduce((a, b) => a + b);
    return this;
  }
};
globalThis.foundry = {
  applications: {
    api: { DialogV2: { wait: async () => ({ action: "copy", quantity: 1 }) } },
    handlebars: { renderTemplate: async (_, data) => data }
  },
  utils: { escapeHTML: String, randomID: () => "sample", deepClone: structuredClone }
};
const { promptItemTransfer } = await import("../scripts/services/item-transfer.mjs");
const { registerChatActions } = await import("../scripts/services/chat-actions.mjs");

const actor = {
  id: "a", uuid: "Actor.a", name: "Test", isOwner: true,
  system: {
    resources: { fate: { value: 3, max: 3 } },
    toObject: () => ({ parameters: { agi: 1 }, equipment: [] })
  },
  async update() { selected = "public"; }
};

for (const [mode, audience] of Object.entries(audiences)) {
  test(`new YAUS cards respect ${mode} visibility at submission`, async () => {
    const send = [
      () => executeRoll(actor, { parameterId: "agi" }),
      () => executeRoll(actor, { parameterId: "agi", isAttack: true, damageFormula: "1d6" }),
      () => rollClearDice(actor),
      () => rollJustD6(actor),
      () => postResourceSpendMessage(actor, "Fate", 1, "Test"),
      () => promptItemTransfer(actor, { name: "Test", quantity: 1 }, { ...actor, id: "b" })
    ];
    for (const action of send) {
      selected = mode;
      messages.length = 0;
      await action();
      assert.equal(messages.length, 1);
      const [card] = messages;
      assert.deepEqual(card.whisper, audience.whisper);
      assert.equal(card.blind, audience.blind);
      assert.equal(card.speaker.actor, actor.id);
      if (card.flags?.yaus.roll.isAttack) assert.equal(card.rolls.length, 2);
    }
  });
}

test("blind re-roll keeps the original chat and 3D dice audience after switching to public", async t => {
  selected = "blind";
  const { message } = await executeRoll(actor, { parameterId: "agi" });
  const updates = [];
  message.author = game.user;
  message.update = async data => updates.push(data);
  const animations = [];
  game.dice3d = { showForRoll: async (...args) => animations.push(args) };
  t.after(() => delete game.dice3d);
  const before = messages.length;
  assert.equal(selected, "public");
  await rerollRollMessage(message, actor);
  assert.equal(messages.length, before);
  assert.ok(updates.some(data => data.content));
  assert.ok(updates.every(data => !("blind" in data) && !("whisper" in data)));
  assert.equal(animations.length, 1);
  assert.deepEqual(animations[0].slice(3, 5), [["gm"], true]);
});

test("hidden rolls cannot expose custom result cards or their controls", () => {
  let render;
  globalThis.Hooks = { on: (hook, fn) => { if (hook === "renderChatMessageHTML") render = fn; } };
  registerChatActions();
  let removed = false;
  render({ isContentVisible: false }, {
    querySelectorAll: selector => {
      assert.equal(selector, ".yaus.chat-card");
      return [{ remove: () => { removed = true; } }];
    }
  });
  assert.equal(removed, true);
});

test("a failed mode lookup never publishes a public fallback", async t => {
  t.mock.method(ChatMessage, "applyMode", () => { throw new Error("mode unavailable"); });
  messages.length = 0;
  await assert.rejects(rollJustD6(actor), /mode unavailable/);
  assert.equal(messages.length, 0);
});
