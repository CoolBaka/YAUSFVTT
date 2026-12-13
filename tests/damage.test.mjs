import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDiceFormula } from "../scripts/helpers/damage.mjs";

test("additional damage formulas accept bare and counted dice", () => {
  assert.equal(normalizeDiceFormula("d12+2"), "1d12+2");
  assert.equal(normalizeDiceFormula("1d6+2"), "1d6+2");
  assert.equal(normalizeDiceFormula("4+2d6"), "4+2d6");
  assert.equal(normalizeDiceFormula("d6 + d4"), "1d6 + 1d4");
  assert.equal(normalizeDiceFormula("-d4+1"), "-1d4+1");
  assert.equal(normalizeDiceFormula(""), "");
});