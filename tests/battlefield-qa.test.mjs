// Run with node --test tests/battlefield-qa.mjs. Uses only in-memory Foundry stand-ins.
import assert from "node:assert/strict";
import test from "node:test";
import {
  placeTokensInBattlefield,
  startBattlefield,
  stopBattlefield
} from "../scripts/services/battlefield.mjs";

function fixture(t) {
  const token = { id: "token", actorId: "actor" };
  const tokens = new Map([[token.id, token]]);
  tokens.contents = [token];
  let state;
  const scene = {
    id: "scene",
    tokens,
    getFlag: () => structuredClone(state),
    setFlag: async (_scope, _key, next) => { state = structuredClone(next); }
  };
  const combats = new Map();
  combats.find = predicate => [...combats.values()].find(predicate);
  function addCombat(id) {
    const combat = {
      id, scene, active: true, started: true, combatants: [],
      async createEmbeddedDocuments(_type, entries) {
        const created = entries.map(data => ({ ...data, id: data.tokenId }));
        this.combatants.push(...created);
        return created;
      },
      async updateEmbeddedDocuments() {},
      setupTurns() {},
      async delete() { combats.delete(id); }
    };
    combats.set(id, combat);
    return combat;
  }
  globalThis.game = { user: { isGM: true }, i18n: { localize: key => key }, combats };
  globalThis.Combat = { create: async () => addCombat("owned") };
  t.after(() => {
    delete globalThis.Combat;
    delete globalThis.game;
  });
  return { scene, combats, addCombat };
}

test("stopping removes a combat created and still managed by this battlefield", async t => {
  const { scene, combats } = fixture(t);
  await startBattlefield(scene);
  await placeTokensInBattlefield(scene, "cqb", ["token"]);
  assert.equal(scene.getFlag().combatCreated, true);
  assert.ok(combats.has("owned"));
  await stopBattlefield(scene);
  assert.equal(combats.has("owned"), false);
});

test("syncing with a manual replacement does not transfer deletion rights", async t => {
  const { scene, combats, addCombat } = fixture(t);
  await startBattlefield(scene);
  await combats.get("owned").delete();
  const manual = addCombat("manual");
  await placeTokensInBattlefield(scene, "cqb", ["token"]);
  assert.equal(scene.getFlag().combatId, manual.id);
  assert.equal(manual.combatants[0].tokenId, "token");
  assert.equal(scene.getFlag().combatCreated, false);
  await stopBattlefield(scene);
  assert.equal(combats.get("manual"), manual);
});

test("stopping before sync never falls back to a manual replacement", async t => {
  const { scene, combats, addCombat } = fixture(t);
  await startBattlefield(scene);
  await combats.get("owned").delete();
  const manual = addCombat("manual");
  await stopBattlefield(scene);
  assert.equal(combats.get("manual"), manual);
});

test("stopping leaves a combat reassigned to another scene intact", async t => {
  const { scene, combats } = fixture(t);
  await startBattlefield(scene);
  const moved = combats.get("owned");
  moved.scene = { id: "other" };
  await stopBattlefield(scene);
  assert.equal(combats.get("owned"), moved);
});
