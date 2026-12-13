import test from "node:test";
import assert from "node:assert/strict";
import {
  replenishNaturalResources,
  revertTimeReplenishment
} from "../scripts/services/phase-clock.mjs";

const state = {
  customResources: [{
    id: "water",
    name: "Water",
    type: "natural",
    value: 2,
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
      lastGainAfter: null
    }
  }]
};

const actor = {
  id: "actor-1",
  name: "Water Carrier",
  type: "character",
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
  modules: {
    get: () => ({ active: true })
  },
  phaseClock: {
    getPhaseCountForDay: () => 5
  },
  actors: [actor],
  i18n: {
    localize: key => key,
    format: (key, data) => `${key}:${JSON.stringify(data)}`
  }
};

globalThis.Actor = {
  updateDocuments: async updates => {
    for (const update of updates) {
      if (update["system.customResources"]) {
        state.customResources = update["system.customResources"];
      }
    }
  }
};

test("time advancement records actual recovery gains and time rollback removes them", async () => {
  await replenishNaturalResources({ day: 1, phase: 0 });
  assert.equal(state.customResources[0].value, 3);
  assert.equal(state.customResources[0].timeReplenish.lastGainDay, 1);
  assert.equal(state.customResources[0].timeReplenish.lastGainBefore, 2);
  assert.equal(state.customResources[0].timeReplenish.lastGainAfter, 3);

  await revertTimeReplenishment({ day: 1, phase: 0 });
  assert.equal(state.customResources[0].value, 2);
  assert.equal(state.customResources[0].timeReplenish.lastGainDay, null);
  assert.equal(state.customResources[0].timeReplenish.lastGainAfter, null);
});

test("time rollback leaves gains from a different time change alone", async () => {
  state.customResources[0].value = 3;
  state.customResources[0].timeReplenish.lastGainDay = 2;
  state.customResources[0].timeReplenish.lastGainPhase = 0;
  state.customResources[0].timeReplenish.lastGainBefore = 2;
  state.customResources[0].timeReplenish.lastGainAfter = 3;

  await revertTimeReplenishment({ day: 1, phase: 0 });
  assert.equal(state.customResources[0].value, 3);
  assert.equal(state.customResources[0].timeReplenish.lastGainDay, 2);
});
