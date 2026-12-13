import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_FISTS_DAMAGE_FORMULA,
  DEFAULT_HIGH_STRESS_ICON,
  getFistsDamageFormula,
  getHighStressIcon,
  migratedFistsDamageFormula,
  migratedHighStressIcon,
  resolveFistsDamageFormula
} from "../scripts/settings.mjs";

globalThis.game = {
  settings: {
    get: () => undefined
  }
};

test("fists damage defaults to 1d2 plus Hand-to-Hand", () => {
  assert.equal(DEFAULT_FISTS_DAMAGE_FORMULA, "1d2 + {skill}");
  assert.equal(resolveFistsDamageFormula(DEFAULT_FISTS_DAMAGE_FORMULA, 5, 3), "1d2 + 3");
  assert.equal(getFistsDamageFormula(), "1d2 + {skill}");
});

test("legacy default fists formulas migrate to the new default", () => {
  assert.equal(
    migratedFistsDamageFormula("{parameter} + {skill}"),
    DEFAULT_FISTS_DAMAGE_FORMULA
  );
  assert.equal(
    migratedFistsDamageFormula("{parameter}+{skill}"),
    DEFAULT_FISTS_DAMAGE_FORMULA
  );
  assert.equal(
    migratedFistsDamageFormula("@parameter + @skill"),
    DEFAULT_FISTS_DAMAGE_FORMULA
  );
  assert.equal(
    migratedFistsDamageFormula("1d4 + {parameter} + {skill}"),
    null
  );
  assert.equal(migratedFistsDamageFormula(""), null);
});

test("high stress defaults to the terror icon", () => {
  assert.equal(DEFAULT_HIGH_STRESS_ICON, "icons/svg/terror.svg");
  assert.equal(getHighStressIcon(), "icons/svg/terror.svg");
});

test("legacy high-stress icon defaults migrate to the terror icon", () => {
  assert.equal(
    migratedHighStressIcon("icons/svg/hazard.svg"),
    DEFAULT_HIGH_STRESS_ICON
  );
  assert.equal(migratedHighStressIcon("icons/svg/eye.svg"), null);
  assert.equal(migratedHighStressIcon(""), null);
});
