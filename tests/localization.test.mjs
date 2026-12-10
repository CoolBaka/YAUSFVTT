import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const en = JSON.parse(fs.readFileSync(path.join(root, "lang/en.json"), "utf8"));
const ru = JSON.parse(fs.readFileSync(path.join(root, "lang/ru.json"), "utf8"));

function flatten(object, prefix = "", result = {}) {
  for (const [key, value] of Object.entries(object)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) flatten(value, full, result);
    else result[full] = value;
  }
  return result;
}

test("L10N-T01 English and Russian key sets match exactly", () => {
  const enKeys = Object.keys(flatten(en)).sort();
  const ruKeys = Object.keys(flatten(ru)).sort();
  assert.deepEqual(ruKeys, enKeys);
});

test("base parameter fallbacks exist in both languages", () => {
  for (const id of ["str", "agi", "will", "mind"]) {
    for (const [name, data] of [["en", en], ["ru", ru]]) {
      assert.ok(data[`YAUS.Parameters.${id}.label`], `${name} missing label ${id}`);
      assert.ok(data[`YAUS.Parameters.${id}.abbr`], `${name} missing abbr ${id}`);
    }
  }
});

test("common error codes used by rules are localized", () => {
  const codes = [
    "noPermission",
    "gmOnly",
    "insufficientFunds",
    "parameterOutOfRange",
    "unknownParameter",
    "parameterAtMaximum",
    "parameterAtMinimum",
    "skillAtMaximum",
    "skillAtMinimum",
    "unknownSkill",
    "professionalLimit",
    "skillNameRequired",
    "alreadyConfirmed",
    "unspentCreationPoints",
    "invalidNpcPool",
    "unknownResource",
    "invalidResource",
    "insufficientResource",
    "invalidResourceAmount",
    "invalidRange",
    "rangeDisabled",
    "invalidRangeModifier",
    "invalidBattlefieldField"
  ];
  for (const code of codes) {
    assert.ok(en[`YAUS.Errors.${code}`], `English missing ${code}`);
    assert.ok(ru[`YAUS.Errors.${code}`], `Russian missing ${code}`);
  }
});
