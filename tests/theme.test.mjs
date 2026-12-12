import test from "node:test";
import assert from "node:assert/strict";
import { COLOR_THEME_PRESETS } from "../scripts/helpers/color-presets.mjs";
import {
  DEFAULT_ACTION_OVERLAY_THEME,
  DEFAULT_CHAT_THEME,
  DEFAULT_THEME
} from "../scripts/rules/parameters.mjs";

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
