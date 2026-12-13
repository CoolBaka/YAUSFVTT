import test from "node:test";
import assert from "node:assert/strict";
import { revertTimeReplenishment } from "../scripts/services/phase-clock.mjs";

const updatePayloads = [];

const actor = {
  id: "actor-1",
  type: "character",
  name: "Water Carrier",
  system: {
    toObject() {
      return {
        customResources: [
          {
            id: "water",
            name: "Water",
            type: "natural",
            value: 4,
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
              processedDay: 1,
              processedPhase: 0,
              lastGainDay: 1,
              lastGainPhase: 0,
              lastGainBefore: 3,
              lastGainAfter: 4
            }
          },
          {
            id: "food",
            name: "Food",
            type: "natural",
            value: 5,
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
              processedDay: 1,
              processedPhase: 0,
              lastGainDay: 1,
              lastGainPhase: 0,
              lastGainBefore: 4,
              lastGainAfter: 5
            }
          },
          {
            id: "stale",
            name: "Stale",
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
              processedDay: 2,
              processedPhase: 0,
              lastGainDay: 2,
              lastGainPhase: 0,
              lastGainBefore: 1,
              lastGainAfter: 2
            }
          }
        ]
      };
    }
  }
};

globalThis.game = {
  user: { id: "gm", isGM: true },
  users: { activeGM: null },
  actors: [actor],
  i18n: {
    localize: key => key,
    format: (key, data) => `${key}:${JSON.stringify(data)}`
  }
};
globalThis.Actor = {
  updateDocuments: async updates => {
    updatePayloads.push(...updates);
  }
};

test("time rollback reverts only the actual gains from the matching time change", async () => {
  const reverted = await revertTimeReplenishment({ day: 1, phase: 0 });
  assert.equal(reverted, 2);
  assert.equal(updatePayloads.length, 1);
  const resources = updatePayloads[0]["system.customResources"];
  assert.equal(resources[0].value, 3);
  assert.equal(resources[1].value, 4);
  assert.equal(resources[2].value, 2);
  for (const resource of resources.slice(0, 2)) {
    assert.equal(resource.timeReplenish.lastGainDay, null);
    assert.equal(resource.timeReplenish.lastGainAfter, null);
  }
  assert.equal(resources[2].timeReplenish.lastGainDay, 2);
  assert.equal(resources[2].timeReplenish.lastGainBefore, 1);
});

test("failed regeneration rollback throws a visible blocking error", async () => {
  globalThis.Actor.updateDocuments = async () => {
    throw new Error("write failed");
  };
  await assert.rejects(
    () => revertTimeReplenishment({ day: 1, phase: 0 }),
    /timeReplenishRevertFailed/
  );
});
