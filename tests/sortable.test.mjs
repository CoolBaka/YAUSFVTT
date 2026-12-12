import test from "node:test";
import assert from "node:assert/strict";
import { swapEntriesById } from "../scripts/helpers/sortable.mjs";

const entries = [
  { id: "a", name: "A" },
  { id: "b", name: "B" },
  { id: "c", name: "C" }
];

test("entries swap positions by ID", () => {
  assert.deepEqual(
    swapEntriesById(entries, "a", "c").map(entry => entry.id),
    ["c", "b", "a"]
  );
  assert.deepEqual(entries.map(entry => entry.id), ["a", "b", "c"]);
});

test("invalid or identical IDs do not change order", () => {
  assert.equal(swapEntriesById(entries, "missing", "a"), null);
  assert.equal(swapEntriesById(entries, "a", "missing"), null);
  assert.equal(swapEntriesById(entries, "a", "a"), null);
});
