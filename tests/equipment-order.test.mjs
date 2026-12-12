import test from "node:test";
import assert from "node:assert/strict";
import {
  equippedAttackRows,
  equippedRowTokens,
  normalizeEquippedOrder,
  swapEquippedOrder
} from "../scripts/helpers/equipment-order.mjs";

const attacks = [{ id: "a1", name: "A1" }, { id: "a2", name: "A2" }];
const equipment = [
  { id: "i1", equipped: true },
  { id: "i2", equipped: false },
  { id: "i3", equipped: true }
];

test("equipped rows default to attacks then equipped items", () => {
  assert.deepEqual(equippedRowTokens(attacks, equipment), [
    "attack:a1",
    "attack:a2",
    "item:i1",
    "item:i3"
  ]);
});

test("stored order is preserved, stale entries removed, new rows appended", () => {
  assert.deepEqual(
    normalizeEquippedOrder(
      ["item:i3", "stale", "attack:a1", "item:i3"],
      attacks,
      equipment
    ),
    ["item:i3", "attack:a1", "attack:a2", "item:i1"]
  );
});

test("equipped tokens swap positions", () => {
  const order = ["attack:a1", "attack:a2", "item:i1"];
  assert.deepEqual(
    swapEquippedOrder(order, "attack:a1", "item:i1"),
    ["item:i1", "attack:a2", "attack:a1"]
  );
  assert.equal(swapEquippedOrder(order, "attack:a1", "missing"), null);
});

test("attack buttons follow combined order and skip non-weapons", () => {
  const gear = [
    { id: "sword", name: "Sword", type: "weapon", equipped: true },
    { id: "cloak", name: "Cloak", type: "clothing", equipped: true },
    { id: "gun", name: "Gun", type: "weapon", equipped: true },
    { id: "axe", name: "Axe", type: "weapon", equipped: false }
  ];
  const rows = equippedAttackRows(attacks, gear, [
    "item:gun",
    "attack:a2",
    "item:cloak",
    "item:sword",
    "item:axe"
  ]);
  assert.deepEqual(rows, [
    { kind: "weapon", id: "gun", name: "Gun" },
    { kind: "attack", id: "a2", name: "A2" },
    { kind: "weapon", id: "sword", name: "Sword" },
    { kind: "attack", id: "a1", name: "A1" }
  ]);
});

test("action overlay cap keeps three attacks in combined order", () => {
  const many = ["a1", "a2", "a3", "a4", "a5"].map(id => ({
    id,
    name: id.toUpperCase()
  }));
  const gear = [
    { id: "gun", name: "Gun", type: "weapon", equipped: true }
  ];
  const rows = equippedAttackRows(
    many,
    gear,
    [
      "attack:a1",
      "item:gun",
      "attack:a2",
      "attack:a3",
      "attack:a4",
      "attack:a5"
    ],
    { maxAttacks: 3 }
  );
  assert.deepEqual(rows, [
    { kind: "attack", id: "a1", name: "A1" },
    { kind: "weapon", id: "gun", name: "Gun" },
    { kind: "attack", id: "a2", name: "A2" },
    { kind: "attack", id: "a3", name: "A3" }
  ]);
});
