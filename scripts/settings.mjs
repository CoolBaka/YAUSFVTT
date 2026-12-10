import {
  DEFAULT_ITEM_TYPE_ICONS,
  ITEM_TYPES,
  MAX_BORDER_WIDTH,
  SYSTEM_ID,
  isValidFont,
  isValidItemIcon
} from "./config.mjs";
import {
  DEFAULT_ACTION_OVERLAY_THEME,
  DEFAULT_DIALOG_THEME,
  DEFAULT_NPC_POOL_OFFSETS,
  DEFAULT_THEME,
  defaultParameterDefinitions,
  normalizeParameterDefinitions
} from "./rules/parameters.mjs";
import {
  defaultSkillDefinitions,
  normalizeDefaultSkills
} from "./rules/default-skills.mjs";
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
  DEFAULT_SKILLS: "defaultSkills",
  ITEM_TYPE_ICONS: "itemTypeIcons",
  DIFFICULTY_PRESETS: "difficultyPresets",
  MAX_EQUIPPED_ARMOR: "maxEquippedArmor",
  FISTS_DAMAGE_FORMULA: "fistsDamageFormula",
  ACTION_OVERLAY_THEME: "actionOverlayTheme",
  DIALOG_THEME: "dialogTheme",
  COLOR_THEME_PRESET: "colorThemePreset"
});

export const DEFAULT_FISTS_DAMAGE_FORMULA = "{parameter} + {skill}";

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

  game.settings.register(SYSTEM_ID, SETTING_KEYS.DEFAULT_SKILLS, {
    name: "YAUS.Settings.DefaultSkills.Name",
    hint: "YAUS.Settings.DefaultSkills.Hint",
    scope: "world",
    config: false,
    type: Array,
    default: defaultSkillDefinitions()
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.ITEM_TYPE_ICONS, {
    name: "YAUS.Settings.ItemIcons.Name",
    hint: "YAUS.Settings.ItemIcons.Hint",
    scope: "world",
    config: false,
    type: Object,
    default: { ...DEFAULT_ITEM_TYPE_ICONS }
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.DIFFICULTY_PRESETS, {
    name: "YAUS.Settings.DifficultyPresets.Name",
    hint: "YAUS.Settings.DifficultyPresets.Hint",
    scope: "world",
    config: false,
    type: Object,
    default: { ...DEFAULT_DIFFICULTY_VALUES }
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.MAX_EQUIPPED_ARMOR, {
    name: "YAUS.Settings.MaxEquippedArmor.Name",
    hint: "YAUS.Settings.MaxEquippedArmor.Hint",
    scope: "world",
    config: false,
    type: Number,
    default: 1
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.FISTS_DAMAGE_FORMULA, {
    name: "YAUS.Settings.FistsDamageFormula.Name",
    hint: "YAUS.Settings.FistsDamageFormula.Hint",
    scope: "world",
    config: false,
    type: String,
    default: DEFAULT_FISTS_DAMAGE_FORMULA
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.ACTION_OVERLAY_THEME, {
    name: "YAUS.Settings.ActionOverlayTheme.Name",
    hint: "YAUS.Settings.ActionOverlayTheme.Hint",
    scope: "world",
    config: false,
    type: Object,
    default: { ...DEFAULT_ACTION_OVERLAY_THEME }
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.DIALOG_THEME, {
    name: "YAUS.Settings.DialogTheme.Name",
    hint: "YAUS.Settings.DialogTheme.Hint",
    scope: "world",
    config: false,
    type: Object,
    default: { ...DEFAULT_DIALOG_THEME }
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.COLOR_THEME_PRESET, {
    name: "YAUS.Settings.ColorTheme.Name",
    hint: "YAUS.Settings.ColorTheme.Hint",
    scope: "world",
    config: false,
    type: String,
    default: "transparentDark"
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

/** Number of armor items a character may equip without a warning. */
export function getMaxEquippedArmor() {
  return numberSetting(SETTING_KEYS.MAX_EQUIPPED_ARMOR, 1, { min: 0, max: 99 });
}

/** Damage formula for the built-in Fists attack. */
export function getFistsDamageFormula() {
  const raw = String(
    game.settings.get(SYSTEM_ID, SETTING_KEYS.FISTS_DAMAGE_FORMULA) ?? ""
  ).trim();
  return raw || DEFAULT_FISTS_DAMAGE_FORMULA;
}

/** Replace fists formula placeholders with the values used by the attack. */
export function resolveFistsDamageFormula(formula, parameterValue, skillLevel) {
  return String(formula ?? DEFAULT_FISTS_DAMAGE_FORMULA)
    .replaceAll("{parameter}", String(parameterValue))
    .replaceAll("{skill}", String(skillLevel))
    .replaceAll("@parameter", String(parameterValue))
    .replaceAll("@skill", String(skillLevel));
}

/** @returns {{font: string, textColor: string, backgroundColor: string, borderColor: string, borderWidth: number, borderOpacity: number, panelBorders: boolean, inventoryBackground: string, inventoryHeaderBackground: string, inventoryBorderColor: string, positiveColor: string, negativeColor: string, stressColor: string}} */
export function getDefaultTheme() {
  const raw = game.settings.get(SYSTEM_ID, SETTING_KEYS.DEFAULT_THEME);
  const color = /^#[0-9a-f]{6}$/i;
  return {
    font: isValidFont(raw?.font) ? raw.font : DEFAULT_THEME.font,
    textColor: color.test(raw?.textColor) ? raw.textColor : DEFAULT_THEME.textColor,
    backgroundColor: color.test(raw?.backgroundColor) ? raw.backgroundColor : DEFAULT_THEME.backgroundColor,
    backgroundOpacity: clampInteger(raw?.backgroundOpacity, DEFAULT_THEME.backgroundOpacity, 0, 100),
    borderColor: color.test(raw?.borderColor) ? raw.borderColor : DEFAULT_THEME.borderColor,
    borderWidth: clampInteger(raw?.borderWidth, DEFAULT_THEME.borderWidth, 0, MAX_BORDER_WIDTH),
    borderOpacity: clampInteger(raw?.borderOpacity, DEFAULT_THEME.borderOpacity, 0, 100),
    panelBorders: raw?.panelBorders === undefined
      ? DEFAULT_THEME.panelBorders
      : raw.panelBorders !== false && raw.panelBorders !== "false",
    inventoryBackground: color.test(raw?.inventoryBackground)
      ? raw.inventoryBackground
      : DEFAULT_THEME.inventoryBackground,
    inventoryHeaderBackground: color.test(raw?.inventoryHeaderBackground)
      ? raw.inventoryHeaderBackground
      : DEFAULT_THEME.inventoryHeaderBackground,
    inventoryBorderColor: color.test(raw?.inventoryBorderColor)
      ? raw.inventoryBorderColor
      : DEFAULT_THEME.inventoryBorderColor,
    positiveColor: color.test(raw?.positiveColor)
      ? raw.positiveColor
      : DEFAULT_THEME.positiveColor,
    negativeColor: color.test(raw?.negativeColor)
      ? raw.negativeColor
      : DEFAULT_THEME.negativeColor,
    stressColor: color.test(raw?.stressColor)
      ? raw.stressColor
      : DEFAULT_THEME.stressColor
  };
}

/** @returns {{background: string, fieldBackground: string, barColor: string, iconColor: string, iconTextColor: string, buttonColor: string}} */
export function getActionOverlayTheme() {
  const raw = game.settings.get(SYSTEM_ID, SETTING_KEYS.ACTION_OVERLAY_THEME);
  const color = /^#[0-9a-f]{6}$/i;
  return {
    background: color.test(raw?.background)
      ? raw.background
      : DEFAULT_ACTION_OVERLAY_THEME.background,
    backgroundOpacity: clampInteger(
      raw?.backgroundOpacity,
      DEFAULT_ACTION_OVERLAY_THEME.backgroundOpacity,
      0,
      100
    ),
    fieldBackground: color.test(raw?.fieldBackground)
      ? raw.fieldBackground
      : DEFAULT_ACTION_OVERLAY_THEME.fieldBackground,
    fieldOpacity: clampInteger(
      raw?.fieldOpacity,
      DEFAULT_ACTION_OVERLAY_THEME.fieldOpacity,
      0,
      100
    ),
    barColor: color.test(raw?.barColor)
      ? raw.barColor
      : DEFAULT_ACTION_OVERLAY_THEME.barColor,
    iconColor: color.test(raw?.iconColor)
      ? raw.iconColor
      : DEFAULT_ACTION_OVERLAY_THEME.iconColor,
    iconTextColor: color.test(raw?.iconTextColor)
      ? raw.iconTextColor
      : DEFAULT_ACTION_OVERLAY_THEME.iconTextColor,
    buttonColor: color.test(raw?.buttonColor)
      ? raw.buttonColor
      : DEFAULT_ACTION_OVERLAY_THEME.buttonColor
  };
}

/** @returns {{background: string, fieldBackground: string, rollButtonText: string}} */
export function getDialogTheme() {
  const raw = game.settings.get(SYSTEM_ID, SETTING_KEYS.DIALOG_THEME);
  const color = /^#[0-9a-f]{6}$/i;
  return {
    background: color.test(raw?.background)
      ? raw.background
      : DEFAULT_DIALOG_THEME.background,
    backgroundOpacity: clampInteger(
      raw?.backgroundOpacity,
      DEFAULT_DIALOG_THEME.backgroundOpacity,
      0,
      100
    ),
    fieldBackground: color.test(raw?.fieldBackground)
      ? raw.fieldBackground
      : DEFAULT_DIALOG_THEME.fieldBackground,
    fieldOpacity: clampInteger(
      raw?.fieldOpacity,
      DEFAULT_DIALOG_THEME.fieldOpacity,
      0,
      100
    ),
    rollButtonText: color.test(raw?.rollButtonText)
      ? raw.rollButtonText
      : DEFAULT_DIALOG_THEME.rollButtonText
  };
}

/** @returns {string} One of the COLOR_THEME_PRESET_IDS values. */
export function getColorThemePreset() {
  const raw = String(
    game.settings.get(SYSTEM_ID, SETTING_KEYS.COLOR_THEME_PRESET) ?? "transparentDark"
  );
  return [
    "dark",
    "white",
    "transparentDark",
    "transparentWhite",
    "cream",
    "custom"
  ].includes(raw) ? raw : "transparentDark";
}

/** @returns {{id: string, name: string, professional: boolean, description: string, effects: object[]}[]} */
export function getDefaultSkills() {
  return normalizeDefaultSkills(
    game.settings.get(SYSTEM_ID, SETTING_KEYS.DEFAULT_SKILLS)
  );
}

/** @returns {{weapon: string, armor: string, clothing: string, misc: string}} */
export function getItemTypeIcons() {
  const raw = game.settings.get(SYSTEM_ID, SETTING_KEYS.ITEM_TYPE_ICONS);
  return Object.fromEntries(ITEM_TYPES.map(type => [
    type,
    isValidItemIcon(type, raw?.[type]) ? raw[type] : DEFAULT_ITEM_TYPE_ICONS[type]
  ]));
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
