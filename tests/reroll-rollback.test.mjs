import test from "node:test";
import assert from "node:assert/strict";

const definitions = [{
  id: "str",
  kind: "base",
  label: "",
  abbreviation: "",
  max: 6,
  excludeFromNpc: false
}];

globalThis.game = {
  user: { id: "gm", isGM: true },
  users: { activeGM: null },
  settings: {
    get: (_scope, key) => key === "parameterDefinitions" ? definitions : undefined
  },
  i18n: {
    localize: key => key,
    format: key => key
  }
};

globalThis.foundry = {
  utils: {
    escapeHTML: value => String(value ?? ""),
    deepClone: value => structuredClone(value),
    getProperty: (object, path) => path.split(".").reduce((value, key) => value?.[key], object),
    setProperty: () => {}
  }
};

function timeReplenishGain() {
  return {
    enabled: true,
    mode: "add",
    interval: 1,
    unit: "days",
    processedDay: 1,
    processedPhase: 0,
    lastReplenish: {
      fromDay: 0,
      fromPhase: 0,
      toDay: 1,
      toPhase: 0,
      before: 3,
      after: 5,
      previousProcessedDay: 0,
      previousProcessedPhase: 0,
      previousLastGainDay: null,
      previousLastGainPhase: null,
      previousLastGainBefore: null,
      previousLastGainAfter: null
    }
  };
}

function makeActor({ value = 5, max = 5, timeReplenish = null } = {}) {
  const resource = {
    id: "focus",
    name: "Focus",
    type: "natural",
    value,
    max,
    maxMode: "fixed",
    maxSource: "",
    timeReplenish
  };
  return {
    uuid: "Actor.test",
    name: "Test",
    documentName: "Actor",
    isOwner: true,
    updates: [],
    system: {
      skills: [],
      customResources: [resource],
      resources: {
        health: { value: 10, max: 10 },
        stress: { value: 5, max: 10 },
        fate: { value: 3, max: 3 }
      },
      derived: { healthMax: 10, fateMax: 3 },
      toObject: () => ({
        customResources: [{
          ...resource,
          timeReplenish: structuredClone(resource.timeReplenish)
        }],
        resources: {
          health: { value: 10, max: 10 },
          stress: { value: 5, max: 10 },
          fate: { value: 3, max: 3 }
        },
        derived: { healthMax: 10, fateMax: 3 }
      })
    },
    async update(update) {
      this.updates.push(update);
    }
  };
}

const changes = [{
  uuid: "Actor.test",
  kind: "custom",
  resourceId: "focus",
  before: 5,
  after: 3
}];
const timeChange = {
  applied: true,
  direction: "advance",
  previousPoint: { day: 0, phase: 0 },
  appliedPoint: { day: 1, phase: 0 }
};
const originalResourceCost = { id: "focus", name: "Focus", cost: 2 };

globalThis.fromUuid = async uuid => uuid === "Actor.test" ? currentActor : null;
let currentActor = null;

const {
  projectedRerollResourceValue,
  revertApplicationChanges,
  rerollRollMessage
} = await import("../scripts/services/rolls.mjs");

test("projected reroll value reverses regeneration before refunding the original cost", () => {
  const actor = makeActor({ value: 5, max: 5, timeReplenish: timeReplenishGain() });
  currentActor = actor;
  const value = projectedRerollResourceValue(actor, {
    resourceId: "focus",
    changes,
    timeChange,
    originalResourceCost
  });
  assert.equal(value, 3);
  assert.equal(actor.updates.length, 0, "projection must not mutate the actor");
});

test("projected reroll value handles the legacy lastGain fallback", () => {
  const actor = makeActor({
    value: 5,
    max: 5,
    timeReplenish: {
      enabled: true,
      mode: "add",
      interval: 1,
      unit: "days",
      processedDay: 1,
      processedPhase: 0,
      lastGainDay: 1,
      lastGainPhase: 0,
      lastGainBefore: 3,
      lastGainAfter: 5
    }
  });
  currentActor = actor;
  assert.equal(projectedRerollResourceValue(actor, {
    resourceId: "focus",
    changes,
    timeChange,
    originalResourceCost
  }), 3);
});

test("reverting consequences uses the opposite order of application", async () => {
  const actor = makeActor({ value: 5, max: 5 });
  currentActor = actor;
  const gainAndCost = [{
    uuid: actor.uuid,
    kind: "custom",
    resourceId: "focus",
    before: 5,
    after: 3
  }, {
    uuid: actor.uuid,
    kind: "custom",
    resourceId: "focus",
    before: 3,
    after: 5
  }];
  await revertApplicationChanges(gainAndCost);
  assert.equal(actor.updates.length, 1);
  assert.equal(actor.updates[0]["system.customResources"][0].value, 5);
});

test("reroll affordability is checked against the projected state before mutation", async () => {
  const actor = makeActor({ value: 5, max: 5, timeReplenish: timeReplenishGain() });
  currentActor = actor;
  const message = {
    id: "message-1",
    flags: {
      yaus: {
        roll: {
          parameterId: "str",
          actorUuid: actor.uuid,
          application: {
            changes: changes.map(change => ({ ...change })),
            resourceCost: { ...originalResourceCost }
          },
          timeChange: { ...timeChange }
        }
      }
    },
    updates: [],
    async update(update) {
      this.updates.push(update);
    }
  };
  await assert.rejects(
    () => rerollRollMessage(message, actor, {
      resourceId: "focus",
      amount: 4,
      dice: "both"
    }),
    error => error.code === "insufficientResource"
      && error.data.available === 3
      && error.data.cost === 4
  );
  assert.equal(actor.updates.length, 0);
  assert.equal(message.updates.length, 0);
});
