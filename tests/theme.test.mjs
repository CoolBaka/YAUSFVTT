import test from "node:test";
import assert from "node:assert/strict";
import { COLOR_THEME_PRESETS } from "../scripts/helpers/color-presets.mjs";
import {
  getActionOverlayTheme,
  getColorThemePreset,
  getDefaultTheme,
  getInterfaceStyle,
  registerSettings
} from "../scripts/settings.mjs";
import {
  DEFAULT_ACTION_OVERLAY_THEME,
  DEFAULT_CHAT_THEME,
  DEFAULT_THEME
} from "../scripts/rules/parameters.mjs";

test("Case File is the world default and switching styles preserves both palettes", t => {
  const registered = new Map();
  const saved = {};
  globalThis.game = { settings: {
    register: (_, key, options) => registered.set(key, options),
    get: (_, key) => saved[key] ?? registered.get(key)?.default
  } };
  t.after(() => { delete globalThis.game; });
  registerSettings();
  assert.equal(registered.get("interfaceStyle").scope, "world");
  assert.equal(registered.get("interfaceStyle").default, "caseFile");
  assert.equal(getInterfaceStyle(), "caseFile");
  assert.equal(getColorThemePreset(), "fieldNotes");
  assert.equal(getDefaultTheme().textColor, COLOR_THEME_PRESETS.fieldNotes.charsheet.textColor);

  saved.defaultTheme = { textColor: "#112233" };
  saved.actionOverlayTheme = { background: "#445566" };
  saved.caseFileAppearance = {
    defaultTheme: { textColor: "#778899" },
    actionOverlayTheme: { background: "#aabbcc" }
  };
  const colors = () => [getDefaultTheme().textColor, getActionOverlayTheme().background];
  saved.interfaceStyle = "classic";
  assert.equal(getInterfaceStyle(), "classic");
  assert.deepEqual(colors(), ["#112233", "#445566"]);
  saved.interfaceStyle = "caseFile";
  assert.deepEqual(colors(), ["#778899", "#aabbcc"]);
  saved.interfaceStyle = "classic";
  assert.deepEqual(colors(), ["#112233", "#445566"]);
});

test("every color preset defines every charsheet theme option", () => {
  const expected = Object.keys(DEFAULT_THEME).sort();
  for (const [id, preset] of Object.entries(COLOR_THEME_PRESETS)) {
    if (!preset) continue;
    assert.deepEqual(Object.keys(preset.charsheet).sort(), expected, id);
    assert.match(preset.charsheet.nameFieldBackground, /^#[0-9a-f]{6}$/i, id);
  }
});

test("every color preset defines every chat theme option", () => {
  const expected = Object.keys(DEFAULT_CHAT_THEME).sort();
  for (const [id, preset] of Object.entries(COLOR_THEME_PRESETS)) {
    if (!preset) continue;
    assert.deepEqual(Object.keys(preset.chat).sort(), expected, id);
    for (const key of expected) {
      if (key === "font") continue;
      if (key.endsWith("Opacity")) {
        assert.ok(Number.isInteger(preset.chat[key]), `${id} ${key}`);
        continue;
      }
      assert.match(preset.chat[key], /^#[0-9a-f]{6}$/i, `${id} ${key}`);
    }
  }
});

test("every color preset defines every action overlay theme option", () => {
  const expected = Object.keys(DEFAULT_ACTION_OVERLAY_THEME).sort();
  for (const [id, preset] of Object.entries(COLOR_THEME_PRESETS)) {
    if (!preset) continue;
    assert.deepEqual(Object.keys(preset.overlay).sort(), expected, id);
    for (const key of expected) {
      if (key.endsWith("Opacity")) {
        assert.ok(Number.isInteger(preset.overlay[key]), `${id} ${key}`);
        continue;
      }
      assert.match(preset.overlay[key], /^#[0-9a-f]{6}$/i, `${id} ${key}`);
    }
  }
});
