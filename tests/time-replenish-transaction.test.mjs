import test from "node:test";
import assert from "node:assert/strict";
import {
  handleRevertTimeReplenishmentQuery,
  replenishNaturalResources,
  revertTimeReplenishment
} from "../scripts/services/phase-clock.mjs";

let state;
let lastOptions = null;

function resetState() {
  state = {
    customResources: [{
      id: "water",
      name: "Water",
      type: "natural",
      value: 2,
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
  lastOptions = null;
}

const actor = {
  id: "actor-1",
  type: "character",
  name: "Water Carrier",
  system: {
    toObject() {
      return {
        customResources: state.customResources.map(resource => ({
          ...resource,
          timeReplenish: { ...resource.timeReplenish }
        }))
      };
    }
  }
};

globalThis.game = {
  user: { id: "gm", isGM: true },
  users: { activeGM: null },
  modules: { get: () => ({ active: true }) },
  phaseClock: { getPhaseCountForDay: () => 5 },
  actors: [actor],
  messages: { get: () => null },
  i18n: { localize: key => key, format: (key, data) => `${key}:${JSON.stringify(data)}` }
};
globalThis.Actor = {
  updateDocuments: async (updates, options) => {
    lastOptions = options;
    for (const update of updates) {
      if (update["system.customResources"]) {
        state.customResources = update["system.customResources"];
      }
    }
  }
};

test("recovery operations record their time change and restore prior timestamps", async () => {
  resetState();
  await replenishNaturalResources(
    { day: 1, phase: 0 },
    { previous: { day: 0, phase: 0 } }
  );
  assert.equal(state.customResources[0].value, 3);
  assert.equal(state.customResources[0].timeReplenish.processedDay, 1);
  assert.equal(state.customResources[0].timeReplenish.lastReplenish.fromDay, 0);
  assert.equal(state.customResources[0].timeReplenish.lastReplenish.previousProcessedDay, 0);

  await replenishNaturalResources(
    { day: 2, phase: 0 },
    { previous: { day: 1, phase: 0 } }
  );
  assert.equal(state.customResources[0].value, 4);
  assert.equal(state.customResources[0].timeReplenish.processedDay, 2);

  const earlier = await revertTimeReplenishment({
    from: { day: 0, phase: 0 },
    to: { day: 1, phase: 0 }
  });
  assert.equal(earlier, 0);
  assert.equal(state.customResources[0].value, 4);

  const latest = await revertTimeReplenishment({
    from: { day: 1, phase: 0 },
    to: { day: 2, phase: 0 }
  });
  assert.equal(latest, 1);
  assert.equal(state.customResources[0].value, 3);
  assert.equal(state.customResources[0].timeReplenish.processedDay, 1);
  assert.equal(state.customResources[0].timeReplenish.lastGainDay, 1);
  assert.equal(state.customResources[0].timeReplenish.lastReplenish, null);
  assert.deepEqual(lastOptions, { yausSkipTimeReplenishReset: true });
});

test("concurrent recovery operations serialize without losing a tick", async () => {
  resetState();
  await Promise.all([
    replenishNaturalResources(
      { day: 1, phase: 0 },
      { previous: { day: 0, phase: 0 } }
    ),
    replenishNaturalResources(
      { day: 2, phase: 0 },
      { previous: { day: 1, phase: 0 } }
    )
  ]);
  assert.equal(state.customResources[0].value, 4);
  assert.equal(state.customResources[0].timeReplenish.processedDay, 2);
});

test("player time-regeneration rollback is relayed to the active GM", async () => {
  resetState();
  let query = null;
  globalThis.game.user = { id: "player", isGM: false };
  globalThis.game.users = {
    activeGM: {
      active: true,
      query: async (name, data, options) => {
        query = { name, data, options };
        return 4;
      }
    }
  };
  const result = await revertTimeReplenishment({
    from: { day: 1, phase: 0 },
    to: { day: 2, phase: 0 },
    messageId: "message-1"
  });
  assert.equal(result, 4);
  assert.equal(query.name, "yaus.revertTimeReplenishment");
  assert.deepEqual(query.data, {
    from: { day: 1, phase: 0 },
    to: { day: 2, phase: 0 },
    messageId: "message-1"
  });
  assert.equal(lastOptions, null);
});

test("player rollback fails cleanly without an active GM", async () => {
  resetState();
  globalThis.game.user = { id: "player", isGM: false };
  globalThis.game.users = { activeGM: null };
  await assert.rejects(
    () => revertTimeReplenishment({ to: { day: 1, phase: 0 } }),
    error => error.code === "noActiveGM"
  );
});

test("the GM query validates the message that requested rollback", async () => {
  resetState();
  const message = {
    author: { id: "player" },
    flags: {
      yaus: {
        roll: {
          timeChange: {
            applied: true,
            appliedPoint: { day: 2, phase: 0 }
          }
        }
      }
    }
  };
  globalThis.game.messages = { get: id => id === "message-1" ? message : null };
  await assert.rejects(
    () => handleRevertTimeReplenishmentQuery({
      to: { day: 2, phase: 0 },
      messageId: "message-1"
    }, { user: { id: "other-player", isGM: false } }),
    error => error.code === "noPermission"
  );
  const reverted = await handleRevertTimeReplenishmentQuery({
    to: { day: 2, phase: 0 },
    messageId: "message-1"
  }, { user: { id: "player", isGM: false } });
  assert.equal(reverted, 0);
});

test("compensating advance rollback must match both endpoints", async () => {
  resetState();
  const message = {
    author: { id: "player" },
    flags: {
      yaus: {
        roll: {
          timeChange: {
            applied: true,
            direction: "revert",
            previousPoint: { day: 0, phase: 0 },
            appliedPoint: { day: 1, phase: 0 }
          }
        }
      }
    }
  };
  globalThis.game.messages = { get: id => id === "message-1" ? message : null };
  await assert.rejects(
    () => handleRevertTimeReplenishmentQuery({
      from: { day: 1, phase: 0 },
      to: { day: 5, phase: 0 },
      messageId: "message-1"
    }, { user: { id: "player", isGM: false } }),
    error => error.code === "noPermission"
  );
  const reverted = await handleRevertTimeReplenishmentQuery({
    from: { day: 1, phase: 0 },
    to: { day: 0, phase: 0 },
    messageId: "message-1"
  }, { user: { id: "player", isGM: false } });
  assert.equal(reverted, 0);
});

test("the GM query accepts a player who owns the roll actor", async () => {
  resetState();
  const message = {
    author: { id: "gm" },
    flags: {
      yaus: {
        roll: {
          actorUuid: "Actor.player",
          timeChange: {
            applied: true,
            appliedPoint: { day: 2, phase: 0 }
          }
        }
      }
    }
  };
  globalThis.game.messages = { get: id => id === "message-1" ? message : null };
  globalThis.fromUuid = async uuid => uuid === "Actor.player"
    ? {
      testUserPermission: (user, permission) => {
        return permission === "OWNER" && user.id === "player";
      }
    }
    : null;
  try {
    const reverted = await handleRevertTimeReplenishmentQuery({
      to: { day: 2, phase: 0 },
      messageId: "message-1"
    }, { user: { id: "player", isGM: false } });
    assert.equal(reverted, 0);
  } finally {
    delete globalThis.fromUuid;
  }
});
