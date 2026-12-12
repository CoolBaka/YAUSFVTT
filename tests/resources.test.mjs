import test from "node:test";
import assert from "node:assert/strict";
import {
  resourceEntries,
  resourceMaxValue,
  resourceOptions,
  resourceValueText
} from "../scripts/helpers/resources.mjs";

globalThis.game = {
  i18n: {
    localize: key => key
  }
};

const actor = {
  system: {
    parameterValues: { str: 3, agi: 4, will: 5 },
    parameters: { str: 2, agi: 4, will: 5 },
    skills: [
      { id: "skill-fight", name: "Fight", level: 2 },
      { id: "skill-magic", name: "Magic", level: 4 }
    ]
  }
};

test("fixed resource maximums keep their stored value", () => {
  const resource = { value: 2, max: 7, maxMode: "fixed" };
  assert.equal(resourceMaxValue(resource, actor), 7);
  assert.equal(resourceValueText(resource, actor), "2 / 7");
});

test("resource maximums can use effective parameter values", () => {
  const resource = {
    value: 2,
    max: 9,
    maxMode: "parameter",
    maxSource: "will"
  };
  assert.equal(resourceMaxValue(resource, actor), 5);
  assert.equal(resourceValueText(resource, actor), "2 / 5");
});

test("resource maximums can use skill levels", () => {
  const resource = {
    value: 1,
    maxMode: "skill",
    maxSource: "skill-magic"
  };
  assert.equal(resourceMaxValue(resource, actor), 4);
  assert.equal(resourceValueText(resource, actor), "1 / 4");
});

test("missing sources and empty fixed maximums mean no maximum", () => {
  assert.equal(resourceMaxValue({ maxMode: "parameter", maxSource: "missing" }, actor), null);
  assert.equal(resourceMaxValue({ maxMode: "skill", maxSource: "missing" }, actor), null);
  assert.equal(resourceMaxValue({ maxMode: "fixed", max: null }, actor), null);
  assert.equal(resourceValueText({ value: 3, maxMode: "fixed", max: null }, actor), "3");
});

test("resource entries and options expose the effective maximum", () => {
  const resources = [
    { id: "fixed", name: "Fixed", value: 1, max: 6, maxMode: "fixed" },
    { id: "dynamic", name: "Dynamic", value: 2, maxMode: "skill", maxSource: "skill-fight" }
  ];
  const entries = resourceEntries(resources, actor);
  assert.equal(entries[0].effectiveMax, 6);
  assert.equal(entries[1].effectiveMax, 2);
  assert.equal(entries[1].hasMax, true);

  const options = resourceOptions(resources, actor);
  assert.equal(options[0].label, "Fixed (1 / 6)");
  assert.equal(options[1].label, "Dynamic (2 / 2)");
});
