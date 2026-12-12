import test from "node:test";
import assert from "node:assert/strict";
import { missingDefaultSkills } from "../scripts/rules/default-skills.mjs";

const defaults = [
  { id: "default-acrobatics", name: "Acrobatics" },
  { id: "default-stealth", name: "Stealth" },
  { id: "default-melee", name: "Melee" }
];

test("missing default skills are matched by ID or name", () => {
  const missing = missingDefaultSkills([
    { id: "default-acrobatics", name: "Acrobatics" },
    { id: "custom-stealth", name: "Stealth" }
  ], defaults);
  assert.deepEqual(missing.map(skill => skill.id), ["default-melee"]);
});

test("matching is case-insensitive and skips blank defaults", () => {
  const missing = missingDefaultSkills(
    [{ id: "custom", name: "  aCROBATICS " }],
    [...defaults, { id: "", name: "" }]
  );
  assert.deepEqual(missing.map(skill => skill.id), ["default-stealth", "default-melee"]);
});

test("all present defaults produce no additions", () => {
  assert.deepEqual(
    missingDefaultSkills([
      { id: "default-acrobatics", name: "Acrobatics" },
      { id: "default-stealth", name: "Stealth" },
      { id: "default-melee", name: "Melee" }
    ], defaults),
    []
  );
});
