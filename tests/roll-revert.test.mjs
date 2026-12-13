import test from "node:test";
import assert from "node:assert/strict";

const state = {
  health: 0,
  stress: 5,
  customResources: [
    { id: "rage", name: "Rage", value: 3, max: 5, maxMode: "fixed", maxSource: "" }
  ]
};

const actor = {
  uuid: "Actor.target",
  documentName: "Actor",
  system: {
    derived: { healthMax: 10, stressMax: 10 },
    resources: {
      get health() {
        return { value: state.health, max: 10 };
      },
      get stress() {
        return { value: state.stress, max: 10 };
      }
    },
    toObject() {
      return {
        customResources: state.customResources.map(resource => ({ ...resource }))
      };
    }
  },
  async update(update) {
    if (update["system.resources.health.value"] !== undefined) {
      state.health = update["system.resources.health.value"];
    }
    if (update["system.resources.stress.value"] !== undefined) {
      state.stress = update["system.resources.stress.value"];
    }
    if (update["system.customResources"]) {
      state.customResources = update["system.customResources"];
    }
  }
};

globalThis.fromUuid = async uuid => (uuid === actor.uuid ? actor : null);

const { revertApplicationChanges } = await import("../scripts/services/rolls.mjs");

test("reverting an application restores actual applied changes with clamping", async () => {
  await revertApplicationChanges([
    { uuid: actor.uuid, kind: "health", before: 3, after: 0 },
    { uuid: actor.uuid, kind: "stress", before: 5, after: 2 },
    {
      uuid: actor.uuid,
      kind: "custom",
      resourceId: "rage",
      before: 5,
      after: 3
    }
  ]);
  assert.equal(state.health, 3);
  assert.equal(state.stress, 8);
  assert.equal(state.customResources[0].value, 5);
});

test("health rollback never exceeds the current maximum", async () => {
  state.health = 10;
  await revertApplicationChanges([
    { uuid: actor.uuid, kind: "health", before: 9, after: 7 }
  ]);
  assert.equal(state.health, 10);
});

test("custom resource rollback never exceeds the resource maximum", async () => {
  state.customResources[0].value = 5;
  await revertApplicationChanges([
    {
      uuid: actor.uuid,
      kind: "custom",
      resourceId: "rage",
      before: 5,
      after: 3
    }
  ]);
  assert.equal(state.customResources[0].value, 5);
});

test("failed actor rollback throws instead of silently continuing", async () => {
  state.health = 5;
  const originalUpdate = actor.update;
  actor.update = async () => {
    throw new Error("write failed");
  };
  try {
    await assert.rejects(
      () => revertApplicationChanges([
        { uuid: actor.uuid, kind: "health", before: 5, after: 3 }
      ]),
      /rerollRollbackFailed/
    );
  } finally {
    actor.update = originalUpdate;
  }
});
