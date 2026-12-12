import test from "node:test";
import assert from "node:assert/strict";
import { reorderSkill } from "../scripts/services/actor-advancement.mjs";
import {
  reorderAttack,
  reorderEquippedItem,
  reorderEquippedRow,
  reorderFeature,
  reorderResource
} from "../scripts/services/actor-content.mjs";
import { sortedResourceEntries } from "../scripts/helpers/resources.mjs";

globalThis.game = {
  user: { isGM: false },
  i18n: { localize: key => key }
};

function makeActor(system) {
  let current = structuredClone(system);
  const actor = {
    isOwner: true,
    system: {
      toObject: () => structuredClone(current)
    },
    update: async update => {
      if (update["system.skills"]) current.skills = structuredClone(update["system.skills"]);
      if (update["system.features"]) current.features = structuredClone(update["system.features"]);
      if (update["system.attacks"]) current.attacks = structuredClone(update["system.attacks"]);
      if (update["system.equipment"]) current.equipment = structuredClone(update["system.equipment"]);
      if (update["system.equippedOrder"]) current.equippedOrder = structuredClone(update["system.equippedOrder"]);
      if (update["system.customResources"]) current.customResources = structuredClone(update["system.customResources"]);
    }
  };
  return { actor, current: () => current };
}

test("skills swap positions", async () => {
  const { actor, current } = makeActor({
    skills: [{ id: "a" }, { id: "b" }, { id: "c" }]
  });
  assert.equal(await reorderSkill(actor, "a", "c"), true);
  assert.deepEqual(current().skills.map(skill => skill.id), ["c", "b", "a"]);
});

test("features swap positions", async () => {
  const { actor, current } = makeActor({
    features: [{ id: "a" }, { id: "b" }, { id: "c" }]
  });
  assert.equal(await reorderFeature(actor, "b", "a"), true);
  assert.deepEqual(current().features.map(feature => feature.id), ["b", "a", "c"]);
});

test("custom attacks swap positions", async () => {
  const { actor, current } = makeActor({
    attacks: [{ id: "a" }, { id: "b" }, { id: "c" }],
    equippedOrder: []
  });
  assert.equal(await reorderAttack(actor, "c", "a"), true);
  assert.deepEqual(current().equippedOrder, [
    "attack:c",
    "attack:b",
    "attack:a"
  ]);
});

test("equipped items swap positions", async () => {
  const { actor, current } = makeActor({
    equipment: [
      { id: "a", equipped: true },
      { id: "b", equipped: true },
      { id: "c", equipped: true }
    ],
    equippedOrder: []
  });
  assert.equal(await reorderEquippedItem(actor, "a", "b"), true);
  assert.deepEqual(current().equippedOrder, ["item:b", "item:a", "item:c"]);
});

test("attacks and equipped items share one order", async () => {
  const { actor, current } = makeActor({
    attacks: [{ id: "a1" }, { id: "a2" }],
    equipment: [
      { id: "i1", equipped: true },
      { id: "i2", equipped: true }
    ],
    equippedOrder: []
  });
  assert.equal(
    await reorderEquippedRow(actor, "attack:a1", "item:i2"),
    true
  );
  assert.deepEqual(current().equippedOrder, [
    "item:i2",
    "attack:a2",
    "item:i1",
    "attack:a1"
  ]);
});

test("same-type attack rows swap within the combined order", async () => {
  const { actor, current } = makeActor({
    attacks: [{ id: "a" }, { id: "b" }, { id: "c" }],
    equipment: [],
    equippedOrder: []
  });
  assert.equal(await reorderEquippedRow(actor, "attack:a", "attack:c"), true);
  assert.deepEqual(current().equippedOrder, [
    "attack:c",
    "attack:b",
    "attack:a"
  ]);
});

test("same-type equipped rows swap within the combined order", async () => {
  const { actor, current } = makeActor({
    attacks: [],
    equipment: [
      { id: "i1", equipped: true },
      { id: "i2", equipped: true }
    ],
    equippedOrder: []
  });
  assert.equal(await reorderEquippedRow(actor, "item:i1", "item:i2"), true);
  assert.deepEqual(current().equippedOrder, ["item:i2", "item:i1"]);
});

test("resources swap positions", async () => {
  const { actor, current } = makeActor({
    customResources: [
      { id: "a", type: "natural" },
      { id: "b", type: "natural" },
      { id: "c", type: "natural" }
    ]
  });
  assert.equal(await reorderResource(actor, "a", "c"), true);
  assert.deepEqual(
    current().customResources.map(resource => resource.id),
    ["c", "b", "a"]
  );
});

test("resources of different types do not swap", async () => {
  const original = [
    { id: "a", type: "natural" },
    { id: "b", type: "ordinary" }
  ];
  const { actor, current } = makeActor({
    customResources: structuredClone(original)
  });
  assert.equal(await reorderResource(actor, "a", "b"), false);
  assert.deepEqual(current().customResources, original);
});

test("resource reordering drives grouped sheet and overlay order", async () => {
  const { actor, current } = makeActor({
    customResources: [
      { id: "n1", type: "natural" },
      { id: "o1", type: "ordinary" },
      { id: "n2", type: "natural" }
    ]
  });
  assert.equal(await reorderResource(actor, "n1", "n2"), true);
  assert.deepEqual(
    sortedResourceEntries(current().customResources).map(resource => resource.id),
    ["n2", "n1", "o1"]
  );
});

test("invalid reorder targets do not write", async () => {
  let updates = 0;
  const actor = {
    isOwner: true,
    system: { toObject: () => ({ skills: [{ id: "a" }] }) },
    update: async () => {
      updates += 1;
    }
  };
  assert.equal(await reorderSkill(actor, "a", "missing"), false);
  assert.equal(updates, 0);
});
