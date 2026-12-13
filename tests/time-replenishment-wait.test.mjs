import test from "node:test";
import assert from "node:assert/strict";

const actorState = {
  customResources: [{
    id: "water",
    name: "Water",
    type: "natural",
    value: 0,
    max: 10,
    maxMode: "fixed",
    maxSource: "",
    timeReplenish: {
      enabled: true,
      mode: "add",
      interval: 1,
      unit: "days",
      anchorDay: 0,
      anchorPhase: 0,
      processedDay: 0,
      processedPhase: 0,
      lastGainDay: null,
      lastGainPhase: null,
      lastGainBefore: null,
      lastGainAfter: null,
      lastReplenish: null
    }
  }]
};

const actor = {
  id: "actor-1",
  type: "character",
  system: {
    toObject: () => ({
      customResources: actorState.customResources.map(resource => ({
        ...resource,
        timeReplenish: { ...resource.timeReplenish }
      }))
    })
  }
};

let activeGM = null;
globalThis.game = {
  user: { id: "gm", isGM: true },
  users: { activeGM },
  actors: [actor],
  modules: {
    get: id => id === "phase-clock" ? { active: true } : null
  },
  phaseClock: {
    getPhaseCountForDay: () => 5,
    getCurrentPhase: () => ({ date: { absoluteDay: 0 }, index: 0 }),
    advanceTime: async () => ({ day: 1, phase: 0 }),
    reduceTime: async () => ({ day: 0, phase: 0 })
  },
  i18n: {
    localize: key => key,
    format: key => key
  }
};

let releaseUpdate = null;
globalThis.Actor = {
  updateDocuments: async () => {
    await new Promise(resolve => {
      releaseUpdate = resolve;
    });
  }
};

const {
  applyRollTimeChange,
  awaitTimeReplenishment,
  handleAwaitTimeReplenishmentQuery,
  handlePhaseClockStateChanged
} = await import("../scripts/services/phase-clock.mjs");

test("a rollback wait started before the hook resolves after regeneration", async () => {
  globalThis.game.user = { id: "gm", isGM: true };
  globalThis.game.users.activeGM = null;
  let settled = null;
  const wait = handleAwaitTimeReplenishmentQuery({
    point: { day: 1, phase: 0 },
    previous: { day: 0, phase: 0 }
  }, { user: { isGM: true } }).then(value => {
    settled = value;
  });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(settled, null, "the wait must not finish before the hook arrives");
  handlePhaseClockStateChanged({
    current: { day: 1, phase: 0 },
    previous: { day: 0, phase: 0 }
  });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(settled, null, "the wait must not finish before regeneration");
  assert.equal(typeof releaseUpdate, "function");
  releaseUpdate();
  await wait;
  assert.equal(settled, true);
});

test("a wait for an in-flight regeneration is awaited", async () => {
  globalThis.game.user = { id: "gm", isGM: true };
  globalThis.game.users.activeGM = null;
  let settled = null;
  handlePhaseClockStateChanged({
    current: { day: 2, phase: 0 },
    previous: { day: 1, phase: 0 }
  });
  const wait = handleAwaitTimeReplenishmentQuery({
    point: { day: 2, phase: 0 },
    previous: { day: 1, phase: 0 }
  }, { user: { isGM: true } }).then(value => {
    settled = value;
  });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(settled, null, "the wait must not finish before regeneration");
  assert.equal(typeof releaseUpdate, "function");
  releaseUpdate();
  await wait;
  assert.equal(settled, true);
});

test("players wait for regeneration through the active GM", async () => {
  const calls = [];
  globalThis.game.user = { id: "player", isGM: false };
  globalThis.game.users.activeGM = {
    active: true,
    query: async (name, data, options) => {
      calls.push({ name, data, options });
      return true;
    }
  };
  const result = await awaitTimeReplenishment(
    { day: 1, phase: 0 },
    { previous: { day: 0, phase: 0 } }
  );
  assert.equal(result, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].name, "yaus.awaitTimeReplenishment");
  assert.deepEqual(calls[0].data, {
    point: { day: 1, phase: 0 },
    previous: { day: 0, phase: 0 }
  });
});

test("applying a time change waits for the matching regeneration", async () => {
  const calls = [];
  globalThis.game.user = { id: "player", isGM: false };
  globalThis.game.users.activeGM = {
    active: true,
    query: async (name, data, options) => {
      calls.push({ name, data, options });
      return true;
    }
  };
  const change = await applyRollTimeChange({
    trigger: "any",
    direction: "advance",
    phases: 1
  });
  assert.deepEqual(change.previousPoint, { day: 0, phase: 0 });
  assert.deepEqual(change.appliedPoint, { day: 1, phase: 0 });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].name, "yaus.awaitTimeReplenishment");
  assert.deepEqual(calls[0].data, {
    point: { day: 1, phase: 0 },
    previous: { day: 0, phase: 0 }
  });
});
