import test from "node:test";
import assert from "node:assert/strict";
import { defaultRangeBand, itemRangeConfig } from "../scripts/helpers/range.mjs";

test("ranged weapons always use their range table", () => {
  const range = itemRangeConfig({
    weaponType: "rangedAgi",
    rangeModifiers: { cqb: -2, close: 0, normal: 1, far: -1 },
    rangeDisabled: { far: true }
  });
  assert.equal(range.enabled, true);
  assert.equal(range.modifiers.cqb, -2);
  assert.equal(range.modifiers.normal, 1);
  assert.equal(range.disabled.far, true);
});

test("special weapons opt into range tables", () => {
  const disabled = itemRangeConfig({
    weaponType: "special",
    rangeEnabled: false,
    rangeModifiers: { cqb: 3 }
  });
  assert.equal(disabled.enabled, false);
  assert.equal(disabled.modifiers.cqb, 3);

  const enabled = itemRangeConfig({
    weaponType: "special",
    rangeEnabled: true,
    rangeModifiers: { cqb: 3 }
  });
  assert.equal(enabled.enabled, true);
  assert.equal(enabled.modifiers.cqb, 3);
});

test("melee weapons do not use range modifiers", () => {
  const range = itemRangeConfig({
    weaponType: "meleeStr",
    rangeModifiers: { cqb: 4 }
  });
  assert.equal(range.enabled, false);
  assert.equal(range.modifiers.cqb, 4);
});

test("range tables store a default distance", () => {
  assert.equal(itemRangeConfig({ weaponType: "rangedAgi" }).defaultRange, "normal");
  assert.equal(
    itemRangeConfig({ weaponType: "rangedAgi", defaultRange: "far" }).defaultRange,
    "far"
  );
  assert.equal(
    itemRangeConfig({ weaponType: "rangedAgi", defaultRange: "invalid" }).defaultRange,
    "normal"
  );
  assert.equal(
    itemRangeConfig({
      weaponType: "special",
      rangeEnabled: true,
      defaultRange: "close"
    }).defaultRange,
    "close"
  );
});

test("attacks without a range table default to CQB", () => {
  assert.equal(defaultRangeBand(itemRangeConfig({ weaponType: "meleeStr" })), "cqb");
  assert.equal(defaultRangeBand(itemRangeConfig({ weaponType: "rangedAgi" })), "normal");
});
