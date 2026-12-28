// Distinct YAUS overlay selections for scene tokens sharing one world actor.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

const DialogV2 = {};
const identity = x => x;
globalThis.foundry = {
  applications: {
    api: { ApplicationV2: class {}, HandlebarsApplicationMixin: identity, DialogV2 },
    handlebars: { renderTemplate: async (_, context) => context.actorName ?? "" }
  },
  utils: {
    deepClone: structuredClone,
    escapeHTML: s => s.replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  }
};
const { actionOverlay: overlay } = await import("../scripts/apps/action-overlay.mjs");

let base, a, b, scene, flags;
function resetPanel() {
  Object.assign(overlay, {
    actor: null, actorId: null, initialized: false,
    build() {}, render: async () => {}, applyMode() {}, panel: null
  });
}

function unlinked(id, sceneId = "s") {
  const token = { id, actorLink: false, name: "Guard " + id, hidden: false };
  token.actor = {
    ...base, system: structuredClone(base.system), token,
    uuid: "Scene." + sceneId + ".Token." + id + ".Actor.base",
    async update(changes) {
      this.system.resources.health.value = changes["system.resources.health.value"];
    }
  };
  return token.actor;
}

beforeEach(() => {
  flags = {};
  base = {
    id: "base", uuid: "Actor.base", name: "Guard", type: "npc", isOwner: true,
    system: {
      resources: {
        health: { value: 10, max: 10 }, stress: { value: 0, max: 10 },
        fate: { value: 2, max: 2 }, defense: { total: 9 }, initiative: { total: 1 }
      }
    }
  };
  a = unlinked("A");
  b = unlinked("B");
  scene = { id: "s", tokens: new Map([["A", a.token], ["B", b.token]]) };
  globalThis.canvas = { scene, tokens: { controlled: [] } };
  globalThis.game = {
    user: {
      isGM: false, getFlag: (_, k) => flags[k],
      setFlag: async (_, k, v) => { flags[k] = v; }
    },
    actors: Object.assign([base], { get: id => id === base.id ? base : null }),
    settings: { get: () => undefined }, modules: new Map(),
    i18n: { localize: identity, format: identity, has: () => false }
  };
  resetPanel();
});

test("Fate controls follow actor type independently of token linking and interface style", async () => {
  overlay.initialize();
  for (const style of ["classic", "caseFile"]) {
    game.settings.get = (_, key) => key === "interfaceStyle" ? style : undefined;
    for (const actor of [base, a]) {
      for (const type of ["character", "npc", "unnamedNpc"]) {
        actor.type = type;
        overlay.setActor(actor);
        const panel = await overlay._buildContext();
        const visible = type !== "unnamedNpc";
        assert.equal(panel.topResources.some(bar => bar.id === "fate"), visible);
        assert.equal(Boolean(panel.fate?.openSpending), visible);
        assert.equal(actor.system.resources.fate.value, 2);
      }
    }
  }
});

test("saved synthetic selection waits for canvas and edits only the chosen token", async () => {
  overlay.initialize();
  overlay.noteToken(b.token, true);
  assert.equal(flags.actionOverlayActorId, b.uuid);
  resetPanel();
  delete globalThis.canvas;
  overlay.initialize();
  assert.equal(overlay.actor, null);
  globalThis.canvas = { scene };
  overlay.refresh();
  assert.equal(overlay.actor, b);
  await overlay.adjustResource("hp", -1);
  assert.deepEqual([base, a, b].map(actor => actor.system.resources.health.value), [10, 10, 9]);
});

test("scene changes, token deletion and relinking never redirect to a sibling or base", () => {
  flags.actionOverlayActorId = b.uuid;
  overlay.initialize();
  canvas.scene = { tokens: new Map([["B", unlinked("B", "other").token]]) };
  overlay.refresh();
  assert.equal(overlay.actor, null);
  canvas.scene = scene;
  scene.tokens.delete("B");
  overlay.refresh();
  assert.equal(overlay.actor, null);
  scene.tokens.set("B", { actorLink: true, actor: base });
  overlay.refresh();
  assert.equal(overlay.actor, null);
  assert.equal(flags.actionOverlayActorId, b.uuid);
  scene.tokens.set("B", b.token);
  overlay.refresh();
  assert.equal(overlay.actor, b);
});

test("legacy world selection and a player's first character work without a canvas", () => {
  delete globalThis.canvas;
  flags.actionOverlayActorId = base.id;
  overlay.initialize();
  assert.equal(overlay.actor, base);
  resetPanel();
  delete flags.actionOverlayActorId;
  const pc = { id: "pc", name: "Player", type: "character", isOwner: true };
  game.actors.push(pc);
  overlay.initialize();
  assert.equal(overlay.actor, pc);
  assert.equal(flags.actionOverlayActorId, pc.id);
});

test("picker distinguishes token names, escapes them and rechecks access after selection", async () => {
  overlay.initialize();
  b.token.name = "<B>";
  DialogV2.input = async ({ content }) => {
    assert.ok(content.includes(a.uuid));
    assert.ok(content.includes(b.uuid));
    assert.ok(content.includes("&lt;B&gt;"));
    return { actorId: b.uuid };
  };
  await overlay.chooseActor();
  assert.equal(overlay.actor, b);
  assert.equal((await overlay._buildContext()).actorName, b.token.name);
  DialogV2.input = async () => {
    a.isOwner = false;
    return { actorId: a.uuid };
  };
  await overlay.chooseActor();
  assert.equal(overlay.actor, b);
  b.token.hidden = true;
  overlay.refresh();
  assert.equal(overlay.actor, null);
  assert.deepEqual(overlay.getSelectableActors(), [base]);
  game.user.isGM = true;
  overlay.refresh();
  assert.equal(overlay.actor, b);
  assert.equal(overlay.getSelectableActors().length, 3);
});

test("stale panel events cannot edit a newly selected, hidden or revoked actor", async () => {
  overlay.initialize();
  overlay.setActor(a);
  overlay.panel = { dataset: { actorKey: a.uuid } };
  overlay.setActor(b);
  async function tryEdit() {
    const dataset = {
      action: "adjustResource", resourceId: "hp", delta: "-1",
      actorField: "system.resources.health.value"
    };
    const event = { target: { closest: () => ({ dataset, value: "2" }) } };
    await overlay._onClick(event);
    await overlay._onChange(event);
    assert.equal(b.system.resources.health.value, 10);
  }
  await tryEdit();
  overlay.panel.dataset.actorKey = b.uuid;
  b.token.hidden = true;
  await tryEdit();
  b.token.hidden = false;
  b.isOwner = false;
  await tryEdit();
  overlay.noteActorUpdate(base);
  assert.equal(overlay.actor, null);
});
