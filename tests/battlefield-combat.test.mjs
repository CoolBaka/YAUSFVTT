import test from "node:test";
import assert from "node:assert/strict";
import { stopBattlefield } from "../scripts/services/battlefield.mjs";

function makeScene(state) {
  const scene = {
    id: "scene-1",
    getFlag: () => structuredClone(state),
    setFlag: async (_scope, _key, value) => {
      scene.persisted = structuredClone(value);
    }
  };
  return scene;
}

function makeCombat() {
  const combat = {
    id: "combat-1",
    deleted: false,
    delete: async () => {
      combat.deleted = true;
    }
  };
  globalThis.game = {
    user: { isGM: true },
    combats: { get: id => (id === combat.id ? combat : undefined) }
  };
  return combat;
}

test("stopping the battlefield clears slots and deletes its Combat", async () => {
  const scene = makeScene({
    active: true,
    initialized: true,
    showAllNonce: 4,
    combatId: "combat-1",
    combatCreated: true,
    position: { left: 10, top: 20 },
    slots: {
      notInBattle: ["token-1"],
      cqb: ["token-2"],
      close: [],
      normal: [],
      far: []
    }
  });
  const combat = makeCombat();

  const state = await stopBattlefield(scene);

  assert.equal(combat.deleted, true);
  assert.equal(state.active, false);
  assert.equal(state.initialized, false);
  assert.equal(state.combatId, null);
  assert.equal(state.combatCreated, false);
  assert.deepEqual(state.slots.notInBattle, []);
  assert.deepEqual(state.slots.cqb, []);
  assert.deepEqual(state.position, { left: 10, top: 20 });
  assert.equal(state.showAllNonce, 4);
  assert.equal(scene.persisted.active, false);
  assert.equal(scene.persisted.combatId, null);
});

test("stopping the battlefield leaves a reused Combat intact", async () => {
  const scene = makeScene({
    active: true,
    initialized: true,
    showAllNonce: 0,
    combatId: "combat-1",
    combatCreated: false,
    position: null,
    slots: {
      notInBattle: [],
      cqb: ["token-2"],
      close: [],
      normal: [],
      far: []
    }
  });
  const combat = makeCombat();

  const state = await stopBattlefield(scene);

  assert.equal(combat.deleted, false);
  assert.equal(state.active, false);
  assert.equal(state.combatId, null);
});
