import test from "node:test";
import assert from "node:assert/strict";

class ApplicationV2 {
  async render() {}
}
const HandlebarsApplicationMixin = Base => class extends Base {};

globalThis.foundry = {
  applications: {
    api: { ApplicationV2, HandlebarsApplicationMixin, DialogV2: {} },
    handlebars: {
      renderTemplate: async () => "",
      getTemplate: async () => () => ""
    }
  },
  utils: {
    escapeHTML: value => String(value ?? ""),
    mergeObject: (left, right) => Object.assign(left ?? {}, right ?? {}),
    getProperty: (object, path) => path.split(".").reduce((value, key) => value?.[key], object),
    setProperty: () => {},
    deepClone: value => structuredClone(value)
  }
};

const defaults = [
  { id: "default-acrobatics", name: "Acrobatics", professional: false, effects: [] },
  { id: "default-stealth", name: "Stealth", professional: false, effects: [] }
];
const actor = {
  id: "actor-1",
  type: "character",
  system: { toObject: () => ({ skills: [] }) }
};
const updates = [];

globalThis.game = {
  user: { isGM: true },
  settings: { get: () => defaults },
  actors: [actor],
  i18n: {
    localize: key => key,
    format: (key, data) => `${key}:${JSON.stringify(data)}`
  }
};
globalThis.ui = {
  notifications: {
    info: () => {},
    warn: () => {},
    error: () => {}
  }
};
globalThis.Actor = {
  updateDocuments: async entries => updates.push(...entries)
};

const { YausSettingsApp } = await import("../scripts/apps/settings-app.mjs");

test("bulk missing skill actions keep the settings instance binding", async () => {
  let renderCalls = 0;
  const app = Object.create(YausSettingsApp.prototype);
  app.render = async () => {
    renderCalls += 1;
  };

  await YausSettingsApp._onAddMissingSkillsToCharacters.call(app);

  assert.equal(renderCalls, 1);
  assert.equal(updates.length, 1);
  assert.deepEqual(
    updates[0]["system.skills"].map(skill => skill.id),
    ["default-acrobatics", "default-stealth"]
  );
});
