import test from "node:test";
import assert from "node:assert/strict";
import { syncLinkedQuantities } from "../scripts/rules/linked-resources.mjs";

test("item quantity changes update linked resource values", () => {
  const result = syncLinkedQuantities({
    equipment: [{ id: "item1", quantity: 5 }],
    resources: [{ id: "res1", value: 2, linkedItemId: "item1" }],
    equipmentChanged: true
  });
  assert.equal(result.resources[0].value, 5);
  assert.equal(result.changed, true);
});

test("resource value changes update linked item quantities", () => {
  const result = syncLinkedQuantities({
    equipment: [{ id: "item1", quantity: 5 }],
    resources: [{ id: "res1", value: 1, linkedItemId: "item1" }],
    resourcesChanged: true
  });
  assert.equal(result.equipment[0].quantity, 1);
  assert.equal(result.changed, true);
});

test("zero quantities are preserved without deleting entries", () => {
  const result = syncLinkedQuantities({
    equipment: [{ id: "item1", quantity: 0 }],
    resources: [{ id: "res1", value: 4, linkedItemId: "item1" }],
    equipmentChanged: true
  });
  assert.equal(result.resources[0].value, 0);
  assert.equal(result.equipment.length, 1);
  assert.equal(result.resources.length, 1);
});

test("links to missing items are cleared", () => {
  const result = syncLinkedQuantities({
    equipment: [],
    resources: [{ id: "res1", value: 3, linkedItemId: "missing" }],
    equipmentChanged: true
  });
  assert.equal(result.resources[0].linkedItemId, "");
  assert.equal(result.changed, true);
});

test("unlinked collections are returned unchanged", () => {
  const result = syncLinkedQuantities({
    equipment: [{ id: "item1", quantity: 2 }],
    resources: [{ id: "res1", value: 9 }],
    equipmentChanged: true,
    resourcesChanged: true
  });
  assert.equal(result.equipment[0].quantity, 2);
  assert.equal(result.resources[0].value, 9);
  assert.equal(result.changed, false);
});
