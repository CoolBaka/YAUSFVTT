// Exercise the real chat render hook, dialog and service permission checks.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { setImmediate as tick } from "node:timers/promises";

const player = { id: "player", isGM: false };
const gm = { id: "gm", isGM: true };
const actors = new Map(), errors = [];
let render, actor, enemy, message, flags;
const DialogV2 = { wait: assert.fail };
Object.assign(globalThis, {
  foundry: {
    applications: {
      api: { DialogV2 },
      handlebars: { renderTemplate: async () => "<form></form>" },
      ux: { FormDataExtended: class { constructor(form) { this.object = form; } } }
    },
    utils: { escapeHTML: String }
  },
  game: { user: player, messages: new Map(), i18n: { localize: String, format: String } },
  fromUuid: async uuid => actors.get(uuid),
  Hooks: { on(event, handler) { if (event === "renderChatMessageHTML") render = handler; } },
  ui: { notifications: { error: detail => errors.push(detail) } }
});
const { registerChatActions } = await import("../scripts/services/chat-actions.mjs");
const { canRerollMessage, rerollRollMessage } = await import("../scripts/services/rolls.mjs");
registerChatActions();

beforeEach(() => {
  game.user = player;
  errors.length = 0;
  DialogV2.wait = assert.fail;
  actor = {
    uuid: "Actor.hero", name: "Hero", documentName: "Actor", isOwner: true,
    system: { resources: { fate: { value: 3, max: 3 } } }
  };
  enemy = { uuid: "Actor.foe", documentName: "Actor", isOwner: false };
  actors.set(actor.uuid, actor);
  actors.set(enemy.uuid, enemy);
  flags = {
    actorUuid: actor.uuid, isAttack: true, rolledAt: 1,
    application: { changes: [{ uuid: actor.uuid, kind: "custom" }] },
    pendingDamage: [{ actorUuid: enemy.uuid, hp: -3 }]
  };
  message = {
    id: "roll", author: player, flags: { yaus: { roll: flags } }, writes: 0,
    canUserModify(user, action) {
      assert.equal(action, "update");
      return this.author.id === user.id || user.isGM;
    },
    async update() { this.writes++; }
  };
  game.messages.set(message.id, message);
});

function button() {
  return {
    dataset: { actorUuid: enemy.uuid },
    remove() { this.removed = true; },
    closest() { return this; },
    addEventListener(type, fn) { this[type] = fn; },
    get visible() { return !this.removed && !this.hidden; }
  };
}
async function controls() {
  const reroll = button(), apply = button(), injury = button();
  render(message, {
    querySelector: key => key.includes("yausReroll") ? reroll : null,
    querySelectorAll: key => key.includes("yausApplyDamage") ? [apply] : [injury]
  });
  await tick();
  return { reroll, apply, injury };
}
function applyHit() {
  flags.pendingDamage = [];
  flags.application.changes.push({ uuid: enemy.uuid, kind: "health", before: 12, after: 9 });
}

test("the player can reroll a pending attack while only the GM can apply enemy damage", async () => {
  const own = await controls();
  assert.ok(own.reroll.visible);
  assert.ok(!own.apply.visible && !own.injury.visible);
  game.user = gm;
  actor.isOwner = false;
  const admin = await controls();
  assert.ok(admin.reroll.visible && admin.apply.visible && admin.injury.visible);
});

test("owning the actor does not authorize rerolling someone else's message", async () => {
  message.author = gm;
  assert.equal((await controls()).reroll.visible, false);
  await assert.rejects(rerollRollMessage(message, actor), { code: "noPermission" });
  assert.equal(message.writes, 0);
});

test("relinking an injured token never offers to add its injury to the prototype", async () => {
  game.user = gm;
  const prototype = enemy;
  enemy = { ...prototype, uuid: "Scene.test.Token.foe.Actor.foe" };
  actors.set(enemy.uuid, prototype);
  assert.equal((await controls()).injury.visible, false);
  actors.delete(enemy.uuid);
});

test("a GM-applied hit requires permission to undo the target's HP change", async () => {
  applyHit();
  assert.equal((await controls()).reroll.visible, false);
  await assert.rejects(rerollRollMessage(message, actor), { code: "rerollNeedsGm" });
  assert.equal(message.writes, 0);
  enemy.isOwner = true;
  assert.equal((await controls()).reroll.visible, true);
  actors.delete(enemy.uuid);
  assert.equal(await canRerollMessage(message, actor), false);
  game.user = gm;
  assert.equal((await controls()).reroll.visible, true);
});

test("busy and failed cards cannot initiate a second action", async () => {
  game.user = gm;
  for (const status of ["rolling", "applying", "failed"]) {
    flags.rerollState = { status };
    const buttons = await controls();
    assert.ok(Object.values(buttons).every(b => !b.visible));
  }
});

for (const [reason, change] of [
  ["the GM applies damage", applyHit],
  ["a newer reroll replaces the result", () => { flags.rerolledAt = 2; }],
  ["actor ownership changes", () => { actor.isOwner = false; }],
  ["the message disappears", () => { game.messages.delete(message.id); }]
]) {
  test("an open reroll dialog exits quietly when " + reason, async () => {
    const { reroll } = await controls();
    let submitted = false;
    DialogV2.wait = async ({ buttons }) => {
      change();
      submitted = true;
      return buttons[0].callback({}, { form: { resourceId: "fate", amount: 1 } });
    };
    await reroll.click({ preventDefault() {}, stopPropagation() {} });
    assert.equal(submitted, true);
    assert.deepEqual(errors, []);
    assert.equal(message.writes, 0);
    assert.equal(actor.system.resources.fate.value, 3);
  });
}
