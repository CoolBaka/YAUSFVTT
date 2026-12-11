import test from "node:test";
import assert from "node:assert/strict";
import {
  saveBattlefieldCanvasPosition,
  setBattlefieldPinned,
  startBattlefield,
  stopBattlefield
} from "../scripts/services/battlefield.mjs";

function makeScene(state) {
  let current = structuredClone(state);
  const scene = {
    id: "scene-1",
    getFlag: () => structuredClone(current),
    setFlag: async (_scope, _key, value) => {
      current = structuredClone(value);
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
  assert.equal(state.pinned, false);
  assert.equal(state.canvasPosition, null);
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

test("pinning stores canvas coordinates and reveals the battlefield", async () => {
  const scene = makeScene({
    active: true,
    initialized: true,
    showAllNonce: 2,
    position: { left: 10, top: 20 },
    slots: {
      notInBattle: [],
      cqb: [],
      close: [],
      normal: [],
      far: []
    }
  });
  makeCombat();

  const pinned = await setBattlefieldPinned(scene, true, {
    canvasPosition: { x: 400, y: 300 }
  });

  assert.equal(pinned.pinned, true);
  assert.deepEqual(pinned.canvasPosition, { x: 400, y: 300 });
  assert.equal(pinned.showAllNonce, 3);
  assert.equal(scene.persisted.pinned, true);

  const unpinned = await setBattlefieldPinned(scene, false, {
    position: { left: 30, top: 40 }
  });
  assert.equal(unpinned.pinned, false);
  assert.equal(unpinned.canvasPosition, null);
  assert.deepEqual(unpinned.position, { left: 30, top: 40 });
});

test("pinned canvas position updates only while pinned", async () => {
  const scene = makeScene({
    active: true,
    initialized: true,
    showAllNonce: 0,
    pinned: true,
    canvasPosition: { x: 1, y: 2 },
    slots: {
      notInBattle: [],
      cqb: [],
      close: [],
      normal: [],
      far: []
    }
  });
  makeCombat();

  const state = await saveBattlefieldCanvasPosition(scene, { x: 5, y: 6 });
  assert.deepEqual(state.canvasPosition, { x: 5, y: 6 });

  await setBattlefieldPinned(scene, false);
  const unchanged = await saveBattlefieldCanvasPosition(scene, { x: 9, y: 9 });
  assert.equal(unchanged.canvasPosition, null);
});

test("starting the battlefield reveals it to every client", async () => {
  const scene = makeScene({
    active: false,
    initialized: true,
    showAllNonce: 3,
    combatId: null,
    combatCreated: false,
    slots: {
      notInBattle: [],
      cqb: [],
      close: [],
      normal: [],
      far: []
    }
  });
  const combat = {
    id: "combat-2",
    active: true,
    started: true,
    combatants: [],
    setupTurns: () => {},
    activate: async () => {},
    startCombat: async () => {},
    createEmbeddedDocuments: async () => [],
    updateEmbeddedDocuments: async () => {},
    deleteEmbeddedDocuments: async () => {}
  };
  globalThis.Combat = {
    create: async () => combat
  };
  globalThis.game = {
    user: { isGM: true },
    i18n: { localize: () => "Battlefield" },
    combats: {
      get: id => (id === combat.id ? combat : undefined),
      find: () => undefined
    }
  };

  const state = await startBattlefield(scene);

  assert.equal(state.active, true);
  assert.equal(state.showAllNonce, 4);
  assert.equal(state.combatId, combat.id);
  assert.equal(scene.persisted.showAllNonce, 4);
});
