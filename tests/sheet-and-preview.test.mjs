import test from "node:test";
import assert from "node:assert/strict";
import { damagePreview, rollPreview } from "../scripts/helpers/roll-formula.mjs";

const base = { parameterValue: 1, parameterName: "AGI", skillLevel: 0, skillName: "Hand-to-hand" };

test("stress can make the final preview negative without a double sign", () => {
  assert.equal(rollPreview({ ...base, modifiers: [0, 0, -2, 0, 0] }),
    "2d6 + 1 AGI + 0 Hand-to-hand − 2 = 2d6 − 1");
});

test("each bonus and penalty gets one sign while labels remain intact", () => {
  assert.equal(rollPreview({ ...base, parameterValue: -1, skillName: "A + B", modifiers: [2, -1, 0, 3, -2] }),
    "2d6 − 1 AGI + 0 A + B + 2 − 1 + 3 − 2 = 2d6 + 1");
  assert.ok(rollPreview({ ...base, modifiers: [-1] }).endsWith("= 2d6 + 0"));
  assert.equal(damagePreview("1d6 + -2 + 1d4"), "1d6 − 2 + 1d4");
});

test("artwork actions open pickers only on editable sheets", async () => {
  globalThis.foundry = { applications: {
    api: { ApplicationV2: class {}, HandlebarsApplicationMixin: base => base },
    sheets: { ActorSheetV2: class {} },
    apps: { DocumentSheetConfig: class {} },
    handlebars: {}
  } };
  const opened = [];
  globalThis.FilePicker = { implementation: class {
    constructor({ current }) { this.current = current; }
    async browse() { opened.push(this.current); }
  } };
  const { YausActorSheet } = await import("../scripts/sheets/actor-sheet.mjs");
  const actor = { img: "portrait.webp", prototypeToken: { texture: { src: "token.webp" } } };
  const { editPortrait, editToken } = YausActorSheet.DEFAULT_OPTIONS.actions;
  for (const isEditable of [false, true]) {
    await editPortrait.call({ actor, isEditable });
    await editToken.call({ actor, isEditable });
    assert.deepEqual(opened, isEditable ? ["portrait.webp", "token.webp"] : []);
  }
});
