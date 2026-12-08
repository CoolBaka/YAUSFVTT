import { SYSTEM_ID, SYSTEM_TITLE } from "./config.mjs";
import {
  CharacterDataModel,
  NpcDataModel
} from "./data/actors.mjs";
import {
  SETTINGS_MENU_ID,
  registerSettings,
  getDefaultTheme,
  getParameterDefinitions,
  getStartingParameterPoints,
  getStartingSkillPoints
} from "./settings.mjs";
import {
  baseParameterCount,
  materializeParameterValues,
  parameterMinimum
} from "./rules/parameters.mjs";
import { computeDerived } from "./rules/derived.mjs";
import { YausActorSheet } from "./sheets/actor-sheet.mjs";
import { YausSettingsApp } from "./apps/settings-app.mjs";

Hooks.once("init", () => {
  console.log(`${SYSTEM_TITLE} | Initializing YAUS ${game.system.version}`);

  CONFIG.Actor.dataModels.character = CharacterDataModel;
  CONFIG.Actor.dataModels.npc = NpcDataModel;

  foundry.documents.collections.Actors.registerSheet(SYSTEM_ID, YausActorSheet, {
    types: ["character", "npc"],
    makeDefault: true,
    label: "YAUS.ActorSheet"
  });

  registerSettings();
  game.settings.registerMenu(SYSTEM_ID, SETTINGS_MENU_ID, {
    name: "YAUS.Settings.Menu.Name",
    label: "YAUS.Settings.Menu.Label",
    hint: "YAUS.Settings.Menu.Hint",
    icon: "fa-solid fa-dice-d6",
    type: YausSettingsApp,
    restricted: true
  });

  CONFIG.YAUS = {
    systemId: SYSTEM_ID,
    baseParameterCount: baseParameterCount(getParameterDefinitions())
  };
});

Hooks.on("preCreateActor", (actor, data) => {
  if (!["character", "npc"].includes(actor.type)) return;

  const definitions = getParameterDefinitions();
  const sourceParameters = actor.system?.parameters ?? {};
  const parameters = materializeParameterValues(sourceParameters, definitions);
  const isCharacter = actor.type === "character";
  const update = { "system.parameters": parameters };

  if (isCharacter && foundry.utils.getProperty(data, "system.creation.parameterPoints") === undefined) {
    update["system.creation.parameterPoints"] = getStartingParameterPoints();
    update["system.creation.skillPoints"] = getStartingSkillPoints();
  }

  if (foundry.utils.getProperty(data, "system.resources.health.value") === undefined) {
    const derived = computeDerived({
      definitions,
      parameters,
      defenseBase: 9,
      modifiers: {
        health: actor.system?.resources?.health?.modifier ?? 0,
        stress: actor.system?.resources?.stress?.modifier ?? 0,
        defense: actor.system?.resources?.defense?.modifier ?? 0,
        initiative: actor.system?.resources?.initiative?.modifier ?? 0
      }
    });
    update["system.resources.health.value"] = derived.healthMax;
  }

  actor.updateSource(update);
});

Hooks.on("updateSetting", setting => {
  if (setting?.key?.startsWith(`${SYSTEM_ID}.`)) {
    for (const actor of game.actors) {
      if (!["character", "npc"].includes(actor.type)) continue;
      actor.prepareData();
      if (actor.sheet?.rendered) actor.sheet.render();
    }
  }
});

Hooks.once("ready", () => {
  const definitions = getParameterDefinitions();
  const missing = [...game.actors].filter(actor => {
    if (!["character", "npc"].includes(actor.type)) return false;
    return definitions.some(definition => {
      return actor.system.parameters?.[definition.id] === undefined;
    });
  });
  if (missing.length) {
    console.info(`${SYSTEM_TITLE} | ${missing.length} actor(s) use fallback values for newly added parameters.`);
  }

  game.yaus = Object.freeze({
    systemId: SYSTEM_ID,
    getParameterDefinitions,
    getDefaultTheme,
    parameterMinimum
  });

  console.log(`${SYSTEM_TITLE} | Ready`);
});

// Stable global namespace for debugging and future phases.
globalThis.YAUS = globalThis.YAUS ?? {};
globalThis.YAUS.systemId = SYSTEM_ID;
