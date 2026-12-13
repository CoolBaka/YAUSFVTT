import test from "node:test";
import assert from "node:assert/strict";
import {
  applyAcrobaticsDodgeDefault,
  defaultSkillDefinitions,
  missingDefaultSkills,
  normalizeDefaultSkills
} from "../scripts/rules/default-skills.mjs";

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

test("hand-to-hand is the default fists skill", () => {
  const definitions = defaultSkillDefinitions();
  assert.equal(
    definitions.find(skill => skill.id === "default-hand-to-hand")?.weaponDefault,
    "fists"
  );
});

test("acrobatics is the default dodge skill", () => {
  const definitions = defaultSkillDefinitions();
  assert.equal(
    definitions.find(skill => skill.id === "default-acrobatics")?.weaponDefault,
    "dodge"
  );
  assert.equal(
    normalizeDefaultSkills([
      { id: "default-acrobatics", name: "Acrobatics" }
    ])[0].weaponDefault,
    "dodge"
  );
});

test("legacy default lists gain the Acrobatics dodge pairing once", () => {
  const legacy = [
    { id: "default-acrobatics", name: "Acrobatics", weaponDefault: "" },
    { id: "default-melee", name: "Melee", weaponDefault: "melee" }
  ];
  const migrated = applyAcrobaticsDodgeDefault(legacy);
  assert.notEqual(migrated, legacy);
  assert.equal(
    migrated.find(skill => skill.id === "default-acrobatics").weaponDefault,
    "dodge"
  );
  assert.equal(
    migrated.find(skill => skill.id === "default-melee").weaponDefault,
    "melee"
  );

  const custom = [
    { id: "default-dodge", name: "Dodge", weaponDefault: "dodge" },
    { id: "default-acrobatics", name: "Acrobatics", weaponDefault: "" }
  ];
  assert.equal(applyAcrobaticsDodgeDefault(custom), custom);
});

test("only one skill can own each weapon default", () => {
  const normalized = normalizeDefaultSkills([
    { id: "a", name: "A", weaponDefault: "fists" },
    { id: "b", name: "B", weaponDefault: "fists" },
    { id: "c", name: "C", weaponDefault: "melee" }
  ]);
  assert.equal(normalized.filter(skill => skill.weaponDefault === "fists").length, 1);
  assert.equal(normalized.find(skill => skill.id === "a").weaponDefault, "fists");
  assert.equal(normalized.find(skill => skill.id === "b").weaponDefault, "");
});
