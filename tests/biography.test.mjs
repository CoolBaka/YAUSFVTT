import test from "node:test";
import assert from "node:assert/strict";
import { resolveBiographyPlaceholders } from "../scripts/helpers/biography.mjs";

const system = {
  parameterValues: { str: 3, agi: 4, will: 4, mind: 2 },
  resources: {
    health: { max: 19 },
    stress: { max: 18 }
  },
  derived: { initiative: 6, defense: 12 },
  customResources: [
    { id: "resource-control", name: "Контроль", value: 8, max: 8 }
  ],
  skills: [
    { id: "default-hand-to-hand", level: 2 },
    { id: "default-melee", level: 3 },
    { id: "skill-custom-electric", level: 3 }
  ]
};

test("legacy biography values are filled without changing the source text", () => {
  const source = [
    "{{@d.brutal}} {{@d.finesse}} {{@d.soul}} {{@d.mind}}",
    "{{@d.hp_max}} {{@d.mhp_max}} {{@d.controlmax}} {{@d.speed}} {{@d.def}}",
    "{{@d.lwound}} {{@d.hwound}}",
    "{{@custom.fight}} {{@custom.melee}} {{@custom.electric}}"
  ].join(" ");
  assert.equal(
    resolveBiographyPlaceholders(source, system),
    "3 4 4 2 19 18 8 6 12 4 9 2 3 3"
  );
  assert.match(source, /\{\{@d\.brutal\}\}/);
});

test("unknown placeholders are left untouched", () => {
  assert.equal(
    resolveBiographyPlaceholders("{{@d.unknown}} {{@custom.missing}}", system),
    "{{@d.unknown}} {{@custom.missing}}"
  );
});
