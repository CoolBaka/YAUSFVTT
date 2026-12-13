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

const gmUser = { id: "gm", isGM: true };
const playerUser = { id: "player", isGM: false };

let updateMode = "resolve";
let pendingUpdates = [];

function resetUpdates(mode = "resolve") {
  updateMode = mode;
  pendingUpdates = [];
}

function releaseUpdates() {
  const pending = pendingUpdates;
  pendingUpdates = [];
  for (const resolve of pending) resolve();
}

globalThis.game = {
  user: gmUser,
  users: { activeGM: null },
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

globalThis.Actor = {
  updateDocuments: async () => {
    if (updateMode === "reject") throw new Error("write failed");
    if (updateMode === "deferred") {
      await new Promise(resolve => pendingUpdates.push(resolve));
    }
  }
};

const {
  applyRollTimeChange,
  awaitTimeReplenishment,
  handleAwaitTimeReplenishmentQuery,
  handlePhaseClockStateChanged,
  handleTimeReplenishmentSequenceQuery
} = await import("../scripts/services/phase-clock.mjs");

function asGM(operation) {
  const previous = globalThis.game.user;
  globalThis.game.user = gmUser;
  try {
    return operation();
  } finally {
    globalThis.game.user = previous;
  }
}

function startReplenishment(current, previous) {
  return asGM(() => {
    handlePhaseClockStateChanged({ current, previous });
  });
}

function installPlayerRouting() {
  globalThis.game.user = playerUser;
  globalThis.game.users.activeGM = {
    active: true,
    query: async (name, data) => {
      if (name === "yaus.timeReplenishmentSequence") {
        return handleTimeReplenishmentSequenceQuery(data, { user: playerUser });
      }
      if (name === "yaus.awaitTimeReplenishment") {
        return handleAwaitTimeReplenishmentQuery(data, { user: playerUser });
      }
      throw new Error(`unexpected query: ${name}`);
    }
  };
}

test("players acknowledge regeneration through the actual GM handler", async () => {
  installPlayerRouting();
  resetUpdates("deferred");
  let settled = null;
  const wait = awaitTimeReplenishment(
    { day: 1, phase: 0 },
    { previous: { day: 0, phase: 0 }, timeout: 1000 }
  ).then(value => {
    settled = value;
  });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(settled, null, "wait must not finish before the hook");
  startReplenishment({ day: 1, phase: 0 }, { day: 0, phase: 0 });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(settled, null, "wait must not finish before regeneration");
  assert.equal(pendingUpdates.length, 1);
  releaseUpdates();
  await wait;
  assert.equal(settled, true);
});

test("failed regeneration is reported as a failed acknowledgement", async () => {
  installPlayerRouting();
  resetUpdates("reject");
  let settled = null;
  const wait = awaitTimeReplenishment(
    { day: 1, phase: 0 },
    { previous: { day: 0, phase: 0 }, timeout: 1000 }
  ).then(value => {
    settled = value;
  });
  await new Promise(resolve => setTimeout(resolve, 0));
  startReplenishment({ day: 1, phase: 0 }, { day: 0, phase: 0 });
  await wait;
  assert.equal(settled, false);
});

test("identical later transitions do not match a stale completion", async () => {
  installPlayerRouting();
  resetUpdates("deferred");
  let first = null;
  const firstWait = awaitTimeReplenishment(
    { day: 1, phase: 0 },
    { previous: { day: 0, phase: 0 }, timeout: 1000 }
  ).then(value => {
    first = value;
  });
  await new Promise(resolve => setTimeout(resolve, 0));
  startReplenishment({ day: 1, phase: 0 }, { day: 0, phase: 0 });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(pendingUpdates.length, 1);
  releaseUpdates();
  await firstWait;
  assert.equal(first, true);

  const sequence = await handleTimeReplenishmentSequenceQuery(
    {},
    { user: playerUser }
  );
  const stale = await handleAwaitTimeReplenishmentQuery({
    point: { day: 1, phase: 0 },
    previous: { day: 0, phase: 0 },
    sinceSequence: sequence,
    timeout: 30
  }, { user: playerUser });
  assert.equal(stale, false, "stale completion must not satisfy a new wait");

  resetUpdates("deferred");
  let second = null;
  const secondWait = handleAwaitTimeReplenishmentQuery({
    point: { day: 1, phase: 0 },
    previous: { day: 0, phase: 0 },
    sinceSequence: sequence,
    timeout: 1000
  }, { user: playerUser }).then(value => {
    second = value;
  });
  await new Promise(resolve => setTimeout(resolve, 0));
  startReplenishment({ day: 1, phase: 0 }, { day: 0, phase: 0 });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(second, null);
  assert.equal(pendingUpdates.length, 1);
  releaseUpdates();
  await secondWait;
  assert.equal(second, true);
});

test("applying a time change waits through the player query", async () => {
  installPlayerRouting();
  resetUpdates("deferred");
  globalThis.game.phaseClock.advanceTime = async () => {
    startReplenishment({ day: 1, phase: 0 }, { day: 0, phase: 0 });
    return { day: 1, phase: 0 };
  };
  let settled = false;
  const applying = applyRollTimeChange({
    trigger: "any",
    direction: "advance",
    phases: 1
  }).then(value => {
    settled = value;
    return value;
  });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(settled, false, "time change must await regeneration");
  assert.equal(pendingUpdates.length, 1);
  releaseUpdates();
  const change = await applying;
  assert.deepEqual(change.previousPoint, { day: 0, phase: 0 });
  assert.deepEqual(change.appliedPoint, { day: 1, phase: 0 });
  assert.equal(change.replenished, true);
});

test("applying a time change reports a failed acknowledgement", async () => {
  installPlayerRouting();
  resetUpdates("reject");
  globalThis.game.phaseClock.advanceTime = async () => {
    startReplenishment({ day: 1, phase: 0 }, { day: 0, phase: 0 });
    return { day: 1, phase: 0 };
  };
  const change = await applyRollTimeChange({
    trigger: "any",
    direction: "advance",
    phases: 1
  });
  assert.deepEqual(change.previousPoint, { day: 0, phase: 0 });
  assert.deepEqual(change.appliedPoint, { day: 1, phase: 0 });
  assert.equal(change.replenished, false);
});

test("a time change is not applied when the regeneration baseline is unavailable", async () => {
  globalThis.game.user = playerUser;
  globalThis.game.users.activeGM = null;
  resetUpdates("resolve");
  let advanced = false;
  globalThis.game.phaseClock.advanceTime = async () => {
    advanced = true;
    return { day: 2, phase: 0 };
  };
  await assert.rejects(
    () => applyRollTimeChange({
      trigger: "any",
      direction: "advance",
      phases: 1
    }),
    error => error.code === "timeReplenishWaitFailed"
  );
  assert.equal(advanced, false);
});
