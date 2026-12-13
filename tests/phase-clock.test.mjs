import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeTimeChange,
  shouldApplyTimeChange
} from "../scripts/helpers/phase-clock.mjs";
import { yausPhaseClockThemes } from "../scripts/helpers/phase-clock-themes.mjs";

test("time-change defaults are any result, advance, one phase", () => {
  assert.deepEqual(normalizeTimeChange({}), {
    trigger: "any",
    direction: "advance",
    phases: 1
  });
  assert.deepEqual(normalizeTimeChange({
    trigger: "success",
    direction: "revert",
    phases: "3"
  }), {
    trigger: "success",
    direction: "revert",
    phases: 3
  });
  assert.equal(normalizeTimeChange({ phases: 0 }).phases, 1);
  assert.equal(normalizeTimeChange({ phases: 99999 }).phases, 9999);
});

test("time-change triggers treat critical results as success or failure", () => {
  const any = normalizeTimeChange({ trigger: "any" });
  const success = normalizeTimeChange({ trigger: "success" });
  const failure = normalizeTimeChange({ trigger: "fail" });
  assert.equal(shouldApplyTimeChange(any, "noDifficulty"), true);
  assert.equal(shouldApplyTimeChange(success, "success"), true);
  assert.equal(shouldApplyTimeChange(success, "criticalSuccess"), true);
  assert.equal(shouldApplyTimeChange(success, "failure"), false);
  assert.equal(shouldApplyTimeChange(failure, "failure"), true);
  assert.equal(shouldApplyTimeChange(failure, "criticalFailure"), true);
  assert.equal(shouldApplyTimeChange(failure, "noDifficulty"), false);
});

test("YAUS theme presets are complete Phase Clock palettes", () => {
  const base = {
    background: "#000000",
    panel: "#111111",
    phaseColors: ["#000000"],
    fontPrimary: "Base Font",
    blur: 6
  };
  const presets = yausPhaseClockThemes(base);
  assert.deepEqual(presets.map(preset => preset.id), [
    "yaus-transparent-dark",
    "yaus-dark",
    "yaus-white",
    "yaus-transparent-white"
  ]);
  for (const preset of presets) {
    assert.match(preset.labelKey, /^YAUS\.PhaseClock\.Theme\./);
    assert.equal(preset.theme.fontPrimary, "Base Font");
    assert.equal(preset.theme.blur, 6);
    assert.equal(preset.theme.phaseColors.length, 8);
    assert.ok(preset.theme.background);
    assert.ok(preset.theme.clockFace);
    assert.ok(preset.theme.calendarBackground);
  }
  assert.equal(presets[0].theme.panelOpacity, 0.72);
  assert.equal(presets[1].theme.panelOpacity, 1);
  assert.equal(presets[2].theme.text, "#1c1a17");
  assert.equal(presets[3].theme.calendarDayBackgroundOpacity, 0.45);
});
