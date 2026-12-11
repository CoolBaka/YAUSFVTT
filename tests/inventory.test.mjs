import test from "node:test";
import assert from "node:assert/strict";
import {
  reorderInventoryItem,
  sortInventory
} from "../scripts/services/actor-content.mjs";

globalThis.game = { user: { isGM: false } };

function makeActor(equipment) {
  let current = structuredClone(equipment);
  const actor = {
    isOwner: true,
    system: {
      toObject: () => ({ equipment: structuredClone(current) })
    },
    update: async update => {
      if (update["system.equipment"]) {
        current = structuredClone(update["system.equipment"]);
      }
    }
  };
  return { actor, items: () => current };
}

test("auto-sorting orders items by type, then by name", async () => {
  const { actor, items } = makeActor([
    { id: "misc", type: "misc", name: "Rope" },
    { id: "weapon-b", type: "weapon", name: "Sword" },
    { id: "armor", type: "armor", name: "Shield" },
    { id: "clothing", type: "clothing", name: "Cloak" },
    { id: "weapon-a", type: "weapon", name: "Axe" },
    { id: "misc-a", type: "misc", name: "Backpack" }
  ]);

  await sortInventory(actor);

  assert.deepEqual(items().map(item => item.id), [
    "weapon-a",
    "weapon-b",
    "armor",
    "clothing",
    "misc-a",
    "misc"
  ]);
});

test("reordering moves an item to the target item's position", async () => {
  const { actor, items } = makeActor([
    { id: "a", type: "misc", name: "A" },
    { id: "b", type: "misc", name: "B" },
    { id: "c", type: "misc", name: "C" },
    { id: "d", type: "misc", name: "D" }
  ]);

  await reorderInventoryItem(actor, "b", "d");
  assert.deepEqual(items().map(item => item.id), ["a", "c", "d", "b"]);

  await reorderInventoryItem(actor, "d", "a");
  assert.deepEqual(items().map(item => item.id), ["d", "a", "c", "b"]);
});
