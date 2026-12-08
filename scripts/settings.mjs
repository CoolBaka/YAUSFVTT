import { SYSTEM_ID, isValidFont } from "./config.mjs";
import {
  DEFAULT_NPC_POOL_OFFSETS,
  DEFAULT_THEME,
  defaultParameterDefinitions,
  normalizeParameterDefinitions
} from "./rules/parameters.mjs";
import {
  DEFAULT_DIFFICULTY_VALUES,
  DIFFICULTY_PRESETS
} from "./rules/dice.mjs";

export const SETTING_KEYS = Object.freeze({
  PARAMETER_DEFINITIONS: "parameterDefinitions",
  ADVANCEMENT_MULTIPLIER: "advancementMultiplier",
  NPC_POOL_OFFSETS: "npcPoolOffsets",
  DEFENSE_BASE: "defenseBase",
  STARTING_PARAMETER_POINTS: "startingParameterPoints",
  STARTING_SKILL_POINTS: "startingSkillPoints",
  DEFAULT_THEME: "defaultTheme",
  DIFFICULTY_PRESETS: "difficultyPresets"
});

export const SETTINGS_MENU_ID = "configuration";

/** Register world settings. Must be called during the init hook. */
export function registerSettings() {
  game.settings.register(SYSTEM_ID, SETTING_KEYS.PARAMETER_DEFINITIONS, {
    name: "YAUS.Settings.ParameterDefinitions.Name",
    hint: "YAUS.Settings.ParameterDefinitions.Hint",
    scope: "world",
    config: false,
    type: Array,
    default: defaultParameterDefinitions()
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.ADVANCEMENT_MULTIPLIER, {
    name: "YAUS.Settings.AdvancementMultiplier.Name",
    hint: "YAUS.Settings.AdvancementMultiplier.Hint",
    scope: "world",
    config: false,
    type: Number,
    default: 1,
    choices: { 1: "YAUS.Settings.Multiplier.x1", 2: "YAUS.Settings.Multiplier.x2", 3: "YAUS.Settings.Multiplier.x3" }
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.NPC_POOL_OFFSETS, {
    name: "YAUS.Settings.NpcOffsets.Name",
    hint: "YAUS.Settings.NpcOffsets.Hint",
    scope: "world",
    config: false,
    type: Object,
    default: { ...DEFAULT_NPC_POOL_OFFSETS }
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.DEFENSE_BASE, {
    name: "YAUS.Settings.DefenseBase.Name",
    hint: "YAUS.Settings.DefenseBase.Hint",
    scope: "world",
    config: false,
    type: Number,
    default: 9
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.STARTING_PARAMETER_POINTS, {
    name: "YAUS.Settings.StartingParameterPoints.Name",
    hint: "YAUS.Settings.StartingParameterPoints.Hint",
    scope: "world",
    config: false,
    type: Number,
    default: 12
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.STARTING_SKILL_POINTS, {
    name: "YAUS.Settings.StartingSkillPoints.Name",
    hint: "YAUS.Settings.StartingSkillPoints.Hint",
    scope: "world",
    config: false,
    type: Number,
    default: 24
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.DEFAULT_THEME, {
    name: "YAUS.Settings.DefaultTheme.Name",
    hint: "YAUS.Settings.DefaultTheme.Hint",
    scope: "world",
    config: false,
    type: Object,
    default: { ...DEFAULT_THEME }
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.DIFFICULTY_PRESETS, {
    name: "YAUS.Settings.DifficultyPresets.Name",
    hint: "YAUS.Settings.DifficultyPresets.Hint",
    scope: "world",
    config: false,
    type: Object,
    default: { ...DEFAULT_DIFFICULTY_VALUES }
  });
}

function numberSetting(key, fallback, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const raw = game.settings.get(SYSTEM_ID, key);
  const value = Number(raw);
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.trunc(value))) : fallback;
}

/** @returns {object[]} Safe, ordered current definitions. */
export function getParameterDefinitions() {
  return normalizeParameterDefinitions(
    game.settings.get(SYSTEM_ID, SETTING_KEYS.PARAMETER_DEFINITIONS)
  );
}

/** @returns {1|2|3} */
export function getAdvancementMultiplier() {
  return numberSetting(SETTING_KEYS.ADVANCEMENT_MULTIPLIER, 1, { min: 1, max: 3 });
}

/** @returns {{weak: number, normal: number, strong: number}} */
export function getNpcPoolOffsets() {
  const raw = game.settings.get(SYSTEM_ID, SETTING_KEYS.NPC_POOL_OFFSETS);
  return {
    weak: clampInteger(raw?.weak, DEFAULT_NPC_POOL_OFFSETS.weak, 0, 999),
    normal: clampInteger(raw?.normal, DEFAULT_NPC_POOL_OFFSETS.normal, 0, 999),
    strong: clampInteger(raw?.strong, DEFAULT_NPC_POOL_OFFSETS.strong, 0, 999)
  };
}

export function getDefenseBase() {
  return numberSetting(SETTING_KEYS.DEFENSE_BASE, 9, { min: 0, max: 99 });
}

export function getStartingParameterPoints() {
  return numberSetting(SETTING_KEYS.STARTING_PARAMETER_POINTS, 12, { min: 0, max: 999 });
}

export function getStartingSkillPoints() {
  return numberSetting(SETTING_KEYS.STARTING_SKILL_POINTS, 24, { min: 0, max: 999 });
}

/** @returns {{font: string, textColor: string, backgroundColor: string}} */
export function getDefaultTheme() {
  const raw = game.settings.get(SYSTEM_ID, SETTING_KEYS.DEFAULT_THEME);
  const color = /^#[0-9a-f]{6}$/i;
  return {
    font: isValidFont(raw?.font) ? raw.font : DEFAULT_THEME.font,
    textColor: color.test(raw?.textColor) ? raw.textColor : DEFAULT_THEME.textColor,
    backgroundColor: color.test(raw?.backgroundColor) ? raw.backgroundColor : DEFAULT_THEME.backgroundColor
  };
}

function clampInteger(value, fallback, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(number)));
}

/** @returns {{easy:number, medium:number, hard:number, veryHard:number, impossible:number}} */
export function getDifficultyPresets() {
  const raw = game.settings.get(SYSTEM_ID, SETTING_KEYS.DIFFICULTY_PRESETS);
  return Object.fromEntries(DIFFICULTY_PRESETS.map(preset => [
    preset.id,
    clampInteger(raw?.[preset.id], preset.value, 0, 999)
  ]));
}
