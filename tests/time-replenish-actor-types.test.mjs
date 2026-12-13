import test from "node:test";
import assert from "node:assert/strict";

function naturalState() {
  return {
    customResources: [{
      id: "water",
      name: "Water",
      type: "natural",
      value: 0,
      max: 5,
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
}

const states = {
  character: naturalState(),
  npc: naturalState(),
  unnamedNpc: naturalState()
};

function cloneState(state) {
  return {
    customResources: state.customResources.map(resource => ({
      ...resource,
      timeReplenish: { ...resource.timeReplenish }
    }))
  };
}

const actors = Object.entries(states).map(([type, state]) => ({
  id: type,
  type,
  system: {
    toObject: () => cloneState(state)
  }
}));

let updates = [];

globalThis.game = {
  user: { id: "gm", isGM: true },
  users: { activeGM: null },
  modules: {
    get: id => id === "phase-clock" ? { active: true } : null
  },
  phaseClock: {
    getPhaseCountForDay: () => 5
  },
  actors,
  i18n: {
    localize: key => key,
    format: key => key
  }
};

globalThis.Actor = {
  updateDocuments: async list => {
    updates.push(...list);
    for (const update of list) {
      const state = states[update._id];
      if (state && update["system.customResources"]) {
        state.customResources = update["system.customResources"];
      }
    }
  }
};

const {
  replenishNaturalResources,
  revertTimeReplenishment
} = await import("../scripts/services/phase-clock.mjs");

test("natural resources regenerate only for characters", async () => {
  const count = await replenishNaturalResources({ day: 1, phase: 0 });
  assert.equal(count, 1);
  assert.deepEqual(updates.map(update => update._id), ["character"]);
  assert.equal(states.character.customResources[0].value, 1);
  assert.equal(states.npc.customResources[0].value, 0);
  assert.equal(states.unnamedNpc.customResources[0].value, 0);
});

test("recorded NPC gains still roll back with their time change", async () => {
  const gain = {
    lastGainDay: 1,
    lastGainPhase: 0,
    lastGainBefore: 0,
    lastGainAfter: 1
  };
  for (const type of ["npc", "unnamedNpc"]) {
    const resource = states[type].customResources[0];
    resource.value = 1;
    Object.assign(resource.timeReplenish, gain);
  }

  updates = [];
  const reverted = await revertTimeReplenishment({
    day: 1,
    phase: 0,
    messageId: "message-1"
  });
  assert.equal(reverted, 3);
  assert.deepEqual(
    updates.map(update => update._id).sort(),
    ["character", "npc", "unnamedNpc"]
  );
  assert.equal(states.character.customResources[0].value, 0);
  assert.equal(states.npc.customResources[0].value, 0);
  assert.equal(states.unnamedNpc.customResources[0].value, 0);
});
