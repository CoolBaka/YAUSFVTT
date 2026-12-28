import { COLOR_THEME_PRESETS, COLOR_THEME_PRESET_IDS } from "./helpers/color-presets.mjs";
import {
  DEFAULT_ITEM_TYPE_ICONS,
  ITEM_TYPES,
  MAX_BORDER_WIDTH,
  PROFESSIONAL_CREATION_LIMIT,
  SYSTEM_ID,
  isValidFont,
  isValidItemIcon
} from "./config.mjs";
import {
  DEFAULT_ACTION_OVERLAY_THEME,
  DEFAULT_CHAT_THEME,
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

const DEFAULT_INTERFACE_STYLE = "caseFile";

export const SETTING_KEYS = Object.freeze({
  PARAMETER_DEFINITIONS: "parameterDefinitions",
  ADVANCEMENT_MULTIPLIER: "advancementMultiplier",
  NPC_POOL_OFFSETS: "npcPoolOffsets",
  DEFENSE_BASE: "defenseBase",
  STARTING_PARAMETER_POINTS: "startingParameterPoints",
  STARTING_SKILL_POINTS: "startingSkillPoints",
  INTERFACE_STYLE: "interfaceStyle",
  CASE_FILE_APPEARANCE: "caseFileAppearance",
  DEFAULT_THEME: "defaultTheme",
  DEFAULT_SKILLS: "defaultSkills",
  SKILLS_DISPLAY: "skillsDisplay",
  BASE_NPC_ATTACK: "baseNpcAttack",
  ITEM_TYPE_ICONS: "itemTypeIcons",
  DIFFICULTY_PRESETS: "difficultyPresets",
  MAX_EQUIPPED_ARMOR: "maxEquippedArmor",
  FISTS_DAMAGE_FORMULA: "fistsDamageFormula",
  PARAMETER_LIMIT: "parameterLimit",
  PROFESSIONAL_SKILL_LIMIT: "professionalSkillLimit",
  INJURY_CHECK_MODE: "injuryCheckMode",
  INJURY_CHECK_STATIC: "injuryCheckStatic",
  INJURY_THRESHOLD_MODE: "injuryThresholdMode",
  INJURY_THRESHOLD_STATIC: "injuryThresholdStatic",
  STRESS_THRESHOLD_MODE: "stressThresholdMode",
  STRESS_PENALTY: "stressPenalty",
  FATE_PENALTY_MODE: "fatePenaltyMode",
  CRIT_EXP: "critExp",
  CRIT_FAIL_EXP: "critFailExp",
  CRIT_EXP_COOLDOWN: "critExpCooldownMinutes",
  ACTION_OVERLAY_THEME: "actionOverlayTheme",
  HIGH_STRESS_ICON_ENABLED: "highStressIconEnabled",
  HIGH_STRESS_ICON: "highStressIcon",
  BATTLEFIELD_MODE: "battlefieldMode",
  CHAT_THEME: "chatTheme",
  DIALOG_THEME: "dialogTheme",
  COLOR_THEME_PRESET: "colorThemePreset",
  BAR_BRAWL_DEFAULTS: "barBrawlDefaults",
  DEFAULT_SKILLS_PER_LEVEL_MIGRATED: "defaultSkillsPerLevelMigrated",
  ACROBATICS_DODGE_MIGRATED: "acrobaticsDodgeMigrated",
  FISTS_DAMAGE_DEFAULT_MIGRATED: "fistsDamageDefaultMigrated",
  HIGH_STRESS_ICON_DEFAULT_MIGRATED: "highStressIconDefaultMigrated"
});

export const DEFAULT_FISTS_DAMAGE_FORMULA = "1d2 + {skill}";
const LEGACY_FISTS_DAMAGE_FORMULAS = new Set([
  "{parameter}+{skill}",
  "@parameter+@skill"
]);
export const DEFAULT_HIGH_STRESS_ICON = "icons/svg/terror.svg";
const LEGACY_HIGH_STRESS_ICON = "icons/svg/hazard.svg";
export const SKILLS_DISPLAY_MODES = Object.freeze(["default", "list"]);
export const ACTOR_SKILLS_DISPLAY_MODES = Object.freeze(["global", ...SKILLS_DISPLAY_MODES]);
export const DEFAULT_BASE_NPC_ATTACK = Object.freeze({
  name: "Custom",
  parameterId: "str",
  skillId: "default-melee",
  damage: "0"
});

export const SETTINGS_MENU_ID = "configuration";

/** Register world settings. Must be called during the init hook. */
export function registerSettings(onAppearanceChange) {
  game.settings.register(SYSTEM_ID, SETTING_KEYS.INTERFACE_STYLE, {
    name: "YAUS.Interface.Name",
    scope: "world",
    config: false,
    type: String,
    choices: { classic: "YAUS.Interface.Classic", caseFile: "YAUS.Interface.CaseFile" },
    default: DEFAULT_INTERFACE_STYLE,
    onChange: onAppearanceChange
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.CASE_FILE_APPEARANCE, {
    name: "YAUS.Interface.CaseFile",
    scope: "world",
    config: false,
    type: Object,
    default: {},
    onChange: onAppearanceChange
  });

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

  game.settings.register(SYSTEM_ID, SETTING_KEYS.SKILLS_DISPLAY, {
    name: "YAUS.Settings.SkillsDisplay.Name",
    hint: "YAUS.Settings.SkillsDisplay.Hint",
    scope: "world",
    config: false,
    type: String,
    default: "default",
    choices: {
      default: "YAUS.Settings.SkillsDisplay.Default",
      list: "YAUS.Settings.SkillsDisplay.List"
    }
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.BASE_NPC_ATTACK, {
    name: "YAUS.Settings.BaseNpcAttack.Name",
    hint: "YAUS.Settings.BaseNpcAttack.Hint",
    scope: "world",
    config: false,
    type: Object,
    default: { ...DEFAULT_BASE_NPC_ATTACK }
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

  game.settings.register(SYSTEM_ID, SETTING_KEYS.PARAMETER_LIMIT, {
    name: "YAUS.Settings.ParameterLimit.Name",
    hint: "YAUS.Settings.ParameterLimit.Hint",
    scope: "world",
    config: false,
    type: Number,
    default: 8
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.PROFESSIONAL_SKILL_LIMIT, {
    name: "YAUS.Settings.ProfessionalSkillLimit.Name",
    hint: "YAUS.Settings.ProfessionalSkillLimit.Hint",
    scope: "world",
    config: false,
    type: Number,
    default: PROFESSIONAL_CREATION_LIMIT
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.INJURY_CHECK_MODE, {
    name: "YAUS.Settings.InjuryCheck.Name",
    hint: "YAUS.Settings.InjuryCheck.Hint",
    scope: "world",
    config: false,
    type: String,
    default: "quarter"
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.INJURY_CHECK_STATIC, {
    name: "YAUS.Settings.InjuryCheck.Static",
    scope: "world",
    config: false,
    type: Number,
    default: 3
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.INJURY_THRESHOLD_MODE, {
    name: "YAUS.Settings.InjuryThreshold.Name",
    hint: "YAUS.Settings.InjuryThreshold.Hint",
    scope: "world",
    config: false,
    type: String,
    default: "half"
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.INJURY_THRESHOLD_STATIC, {
    name: "YAUS.Settings.InjuryThreshold.Static",
    scope: "world",
    config: false,
    type: Number,
    default: 5
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.STRESS_THRESHOLD_MODE, {
    name: "YAUS.Settings.StressThreshold.Name",
    hint: "YAUS.Settings.StressThreshold.Hint",
    scope: "world",
    config: false,
    type: String,
    default: "half"
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.STRESS_PENALTY, {
    name: "YAUS.Settings.StressPenalty.Name",
    hint: "YAUS.Settings.StressPenalty.Hint",
    scope: "world",
    config: false,
    type: Number,
    default: 2
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.FATE_PENALTY_MODE, {
    name: "YAUS.Settings.FatePenalty.Name",
    hint: "YAUS.Settings.FatePenalty.Hint",
    scope: "world",
    config: false,
    type: String,
    default: "progressive"
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.CRIT_EXP, {
    name: "YAUS.Settings.CritExp.Name",
    hint: "YAUS.Settings.CritExp.Hint",
    scope: "world",
    config: false,
    type: Number,
    default: 0
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.CRIT_FAIL_EXP, {
    name: "YAUS.Settings.CritFailExp.Name",
    hint: "YAUS.Settings.CritFailExp.Hint",
    scope: "world",
    config: false,
    type: Number,
    default: 0
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.CRIT_EXP_COOLDOWN, {
    name: "YAUS.Settings.CritExpCooldown.Name",
    hint: "YAUS.Settings.CritExpCooldown.Hint",
    scope: "world",
    config: false,
    type: Number,
    default: 360
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.ACTION_OVERLAY_THEME, {
    name: "YAUS.Settings.ActionOverlayTheme.Name",
    hint: "YAUS.Settings.ActionOverlayTheme.Hint",
    scope: "world",
    config: false,
    type: Object,
    default: { ...DEFAULT_ACTION_OVERLAY_THEME }
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.HIGH_STRESS_ICON_ENABLED, {
    name: "YAUS.Settings.HighStressIcon.Enabled",
    hint: "YAUS.Settings.HighStressIcon.EnabledHint",
    scope: "world",
    config: false,
    type: Boolean,
    default: false
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.HIGH_STRESS_ICON, {
    name: "YAUS.Settings.HighStressIcon.Icon",
    hint: "YAUS.Settings.HighStressIcon.IconHint",
    scope: "world",
    config: false,
    type: String,
    default: DEFAULT_HIGH_STRESS_ICON
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.BATTLEFIELD_MODE, {
    name: "YAUS.Settings.Battlefield.Name",
    hint: "YAUS.Settings.Battlefield.Hint",
    scope: "world",
    config: false,
    type: String,
    default: "fixed",
    choices: {
      floating: "YAUS.Settings.Battlefield.Floating",
      fixed: "YAUS.Settings.Battlefield.Fixed"
    }
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.CHAT_THEME, {
    name: "YAUS.Settings.ChatTheme.Name",
    hint: "YAUS.Settings.ChatTheme.Hint",
    scope: "world",
    config: false,
    type: Object,
    default: { ...DEFAULT_CHAT_THEME }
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

  game.settings.register(SYSTEM_ID, SETTING_KEYS.BAR_BRAWL_DEFAULTS, {
    name: "YAUS.BarBrawl.Menu.Name",
    hint: "YAUS.BarBrawl.Menu.Hint",
    scope: "world",
    config: false,
    type: Object,
    default: {}
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.DEFAULT_SKILLS_PER_LEVEL_MIGRATED, {
    name: "Default skills per-level migration",
    scope: "world",
    config: false,
    type: Boolean,
    default: false
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.ACROBATICS_DODGE_MIGRATED, {
    name: "Acrobatics Dodge default migration",
    scope: "world",
    config: false,
    type: Boolean,
    default: false
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.FISTS_DAMAGE_DEFAULT_MIGRATED, {
    name: "Fists damage default migration",
    scope: "world",
    config: false,
    type: Boolean,
    default: false
  });

  game.settings.register(SYSTEM_ID, SETTING_KEYS.HIGH_STRESS_ICON_DEFAULT_MIGRATED, {
    name: "High-stress icon default migration",
    scope: "world",
    config: false,
    type: Boolean,
    default: false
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

/** Replacement for a saved legacy default fists formula, if any. */
export function migratedFistsDamageFormula(raw) {
  const compact = String(raw ?? "").replace(/\s+/g, "");
  return LEGACY_FISTS_DAMAGE_FORMULAS.has(compact)
    ? DEFAULT_FISTS_DAMAGE_FORMULA
    : null;
}

/** Replace fists formula placeholders with the values used by the attack. */
export function resolveFistsDamageFormula(formula, parameterValue, skillLevel) {
  return String(formula ?? DEFAULT_FISTS_DAMAGE_FORMULA)
    .replaceAll("{parameter}", String(parameterValue))
    .replaceAll("{skill}", String(skillLevel))
    .replaceAll("@parameter", String(parameterValue))
    .replaceAll("@skill", String(skillLevel));
}

/** Normal maximum level for parameters in this world. */
export function getParameterLimit() {
  return numberSetting(SETTING_KEYS.PARAMETER_LIMIT, 8, { min: 1, max: 99 });
}

/** Maximum number of positive-level professional skills during character creation. */
export function getProfessionalSkillLimit() {
  return numberSetting(
    SETTING_KEYS.PROFESSIONAL_SKILL_LIMIT,
    PROFESSIONAL_CREATION_LIMIT,
    { min: 0, max: 99 }
  );
}

/** @returns {"half"|"quarter"|"static"} */
export function getInjuryCheckMode() {
  const raw = String(
    game.settings.get(SYSTEM_ID, SETTING_KEYS.INJURY_CHECK_MODE) ?? "quarter"
  );
  return ["half", "quarter", "static"].includes(raw) ? raw : "quarter";
}

export function getInjuryCheckStatic() {
  return numberSetting(SETTING_KEYS.INJURY_CHECK_STATIC, 3, { min: 0, max: 9999 });
}

export function getInjuryThresholdMode() {
  const raw = String(
    game.settings.get(SYSTEM_ID, SETTING_KEYS.INJURY_THRESHOLD_MODE) ?? "half"
  );
  return ["half", "quarter", "static"].includes(raw) ? raw : "half";
}

export function getInjuryThresholdStatic() {
  return numberSetting(SETTING_KEYS.INJURY_THRESHOLD_STATIC, 5, { min: 0, max: 9999 });
}

/** @returns {"half"|"threeQuarters"} */
export function getStressThresholdMode() {
  const raw = String(
    game.settings.get(SYSTEM_ID, SETTING_KEYS.STRESS_THRESHOLD_MODE) ?? "half"
  );
  return ["half", "threeQuarters"].includes(raw) ? raw : "half";
}

export function getStressPenalty() {
  return numberSetting(SETTING_KEYS.STRESS_PENALTY, 2, { min: 0, max: 99 });
}

/** @returns {"always"|"progressive"} */
export function getFatePenaltyMode() {
  const raw = String(
    game.settings.get(SYSTEM_ID, SETTING_KEYS.FATE_PENALTY_MODE) ?? "progressive"
  );
  return ["always", "progressive"].includes(raw) ? raw : "progressive";
}

export function getCritExp() {
  return numberSetting(SETTING_KEYS.CRIT_EXP, 0, { min: 0, max: 999999 });
}

export function getCritFailExp() {
  return numberSetting(SETTING_KEYS.CRIT_FAIL_EXP, 0, { min: 0, max: 999999 });
}

export function getCritExpCooldownMinutes() {
  return numberSetting(SETTING_KEYS.CRIT_EXP_COOLDOWN, 360, { min: 0, max: 999999 });
}

export function getInterfaceStyle() {
  const saved = game.settings.get(SYSTEM_ID, SETTING_KEYS.INTERFACE_STYLE);
  return saved === "classic" ? "classic" : DEFAULT_INTERFACE_STYLE;
}

// Classic keeps its original setting keys. A fresh Case File world needs no migration.
const fieldNotes = COLOR_THEME_PRESETS.fieldNotes;
const caseFileDefaults = {
  [SETTING_KEYS.DEFAULT_THEME]: fieldNotes.charsheet,
  [SETTING_KEYS.ACTION_OVERLAY_THEME]: fieldNotes.overlay,
  [SETTING_KEYS.CHAT_THEME]: fieldNotes.chat,
  [SETTING_KEYS.DIALOG_THEME]: fieldNotes.dialog,
  [SETTING_KEYS.COLOR_THEME_PRESET]: "fieldNotes"
};

function appearanceValue(key, style = getInterfaceStyle()) {
  if (style !== "caseFile") return game.settings.get(SYSTEM_ID, key);
  const saved = game.settings.get(SYSTEM_ID, SETTING_KEYS.CASE_FILE_APPEARANCE);
  return saved?.[key] ?? caseFileDefaults[key];
}

/** @returns {{font: string, textColor: string, backgroundColor: string, backgroundOpacity: number, nameFieldBackground: string, borderColor: string, borderWidth: number, borderOpacity: number, panelBorders: boolean, inventoryBackground: string, inventoryHeaderBackground: string, inventoryBorderColor: string, positiveColor: string, negativeColor: string, stressColor: string}} */
export function getDefaultTheme(style) {
  const raw = appearanceValue(SETTING_KEYS.DEFAULT_THEME, style);
  const color = /^#[0-9a-f]{6}$/i;
  return {
    font: isValidFont(raw?.font) ? raw.font : DEFAULT_THEME.font,
    textColor: color.test(raw?.textColor) ? raw.textColor : DEFAULT_THEME.textColor,
    backgroundColor: color.test(raw?.backgroundColor) ? raw.backgroundColor : DEFAULT_THEME.backgroundColor,
    backgroundOpacity: clampInteger(raw?.backgroundOpacity, DEFAULT_THEME.backgroundOpacity, 0, 100),
    nameFieldBackground: color.test(raw?.nameFieldBackground)
      ? raw.nameFieldBackground
      : DEFAULT_THEME.nameFieldBackground,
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
      : DEFAULT_THEME.stressColor,
    featureIconColor: color.test(raw?.featureIconColor)
      ? raw.featureIconColor
      : DEFAULT_THEME.featureIconColor,
    featureIconOpacity: clampInteger(
      raw?.featureIconOpacity,
      DEFAULT_THEME.featureIconOpacity,
      0,
      100
    )
  };
}

/** @returns {{background: string, fieldBackground: string, barColor: string, iconColor: string, iconTextColor: string, buttonColor: string}} */
export function getActionOverlayTheme(style) {
  const raw = appearanceValue(SETTING_KEYS.ACTION_OVERLAY_THEME, style);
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
    hpBarColor: color.test(raw?.hpBarColor)
      ? raw.hpBarColor
      : DEFAULT_ACTION_OVERLAY_THEME.hpBarColor,
    stressBarColor: color.test(raw?.stressBarColor)
      ? raw.stressBarColor
      : DEFAULT_ACTION_OVERLAY_THEME.stressBarColor,
    fateBarColor: color.test(raw?.fateBarColor)
      ? raw.fateBarColor
      : DEFAULT_ACTION_OVERLAY_THEME.fateBarColor,
    customBarColor: color.test(raw?.customBarColor)
      ? raw.customBarColor
      : DEFAULT_ACTION_OVERLAY_THEME.customBarColor,
    positiveButtonColor: color.test(raw?.positiveButtonColor)
      ? raw.positiveButtonColor
      : DEFAULT_ACTION_OVERLAY_THEME.positiveButtonColor,
    negativeButtonColor: color.test(raw?.negativeButtonColor)
      ? raw.negativeButtonColor
      : DEFAULT_ACTION_OVERLAY_THEME.negativeButtonColor,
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

/** @returns {boolean} True when high-stress token icons are enabled. */
export function getHighStressIconEnabled() {
  return Boolean(game.settings.get(SYSTEM_ID, SETTING_KEYS.HIGH_STRESS_ICON_ENABLED));
}

/** @returns {string} Icon path used when an actor is above the stress threshold. */
export function getHighStressIcon() {
  const raw = String(
    game.settings.get(SYSTEM_ID, SETTING_KEYS.HIGH_STRESS_ICON) ?? ""
  ).trim();
  return raw || DEFAULT_HIGH_STRESS_ICON;
}

/** Replacement for a saved legacy high-stress icon, if any. */
export function migratedHighStressIcon(raw) {
  return String(raw ?? "").trim() === LEGACY_HIGH_STRESS_ICON
    ? DEFAULT_HIGH_STRESS_ICON
    : null;
}

/** @returns {"floating"|"fixed"} */
export function getBattlefieldMode() {
  const raw = String(
    game.settings.get(SYSTEM_ID, SETTING_KEYS.BATTLEFIELD_MODE) ?? "fixed"
  );
  return ["floating", "fixed"].includes(raw) ? raw : "fixed";
}

/** @returns {{font: string, background: string, backgroundOpacity: number, wrapperBackground: string, wrapperBackgroundOpacity: number, borderColor: string, textColor: string, mutedTextColor: string, headerTextColor: string, accentTextColor: string, positiveTextColor: string, negativeTextColor: string}} */
export function getChatTheme(style) {
  const raw = appearanceValue(SETTING_KEYS.CHAT_THEME, style);
  const color = /^#[0-9a-f]{6}$/i;
  const pick = (key, fallback) => color.test(raw?.[key]) ? raw[key] : fallback;
  return {
    font: isValidFont(raw?.font) ? raw.font : DEFAULT_CHAT_THEME.font,
    background: pick("background", DEFAULT_CHAT_THEME.background),
    backgroundOpacity: clampInteger(
      raw?.backgroundOpacity,
      DEFAULT_CHAT_THEME.backgroundOpacity,
      0,
      100
    ),
    wrapperBackground: pick("wrapperBackground", DEFAULT_CHAT_THEME.wrapperBackground),
    wrapperBackgroundOpacity: clampInteger(
      raw?.wrapperBackgroundOpacity,
      DEFAULT_CHAT_THEME.wrapperBackgroundOpacity,
      0,
      100
    ),
    borderColor: pick("borderColor", DEFAULT_CHAT_THEME.borderColor),
    textColor: pick("textColor", DEFAULT_CHAT_THEME.textColor),
    mutedTextColor: pick("mutedTextColor", DEFAULT_CHAT_THEME.mutedTextColor),
    headerTextColor: pick("headerTextColor", DEFAULT_CHAT_THEME.headerTextColor),
    accentTextColor: pick("accentTextColor", DEFAULT_CHAT_THEME.accentTextColor),
    positiveTextColor: pick("positiveTextColor", DEFAULT_CHAT_THEME.positiveTextColor),
    negativeTextColor: pick("negativeTextColor", DEFAULT_CHAT_THEME.negativeTextColor)
  };
}

/** @returns {{background: string, fieldBackground: string, rollButtonText: string}} */
export function getDialogTheme(style) {
  const raw = appearanceValue(SETTING_KEYS.DIALOG_THEME, style);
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

/** @returns {object} Raw Bar Brawl Integration presets keyed by actor type. */
export function getBarBrawlDefaults() {
  const raw = game.settings.get(SYSTEM_ID, SETTING_KEYS.BAR_BRAWL_DEFAULTS);
  return raw && typeof raw === "object" ? raw : {};
}

export async function setBarBrawlDefaults(defaults) {
  await game.settings.set(SYSTEM_ID, SETTING_KEYS.BAR_BRAWL_DEFAULTS, defaults ?? {});
}

/** @returns {string} One of the COLOR_THEME_PRESET_IDS values. */
export function getColorThemePreset(style) {
  const raw = appearanceValue(SETTING_KEYS.COLOR_THEME_PRESET, style);
  return COLOR_THEME_PRESET_IDS.includes(raw) ? raw : "transparentDark";
}

/** @returns {{id: string, name: string, professional: boolean, description: string, effects: object[]}[]} */
export function getDefaultSkills() {
  return normalizeDefaultSkills(
    game.settings.get(SYSTEM_ID, SETTING_KEYS.DEFAULT_SKILLS)
  );
}

/** @returns {"default"|"list"} */
export function getSkillsDisplay() {
  const raw = String(
    game.settings.get(SYSTEM_ID, SETTING_KEYS.SKILLS_DISPLAY) ?? "default"
  );
  return SKILLS_DISPLAY_MODES.includes(raw) ? raw : "default";
}

/** Resolve one actor's skills display, falling back to the world setting. */
export function getActorSkillsDisplay(actor) {
  const raw = String(actor?.system?.skillsDisplay ?? "global");
  return SKILLS_DISPLAY_MODES.includes(raw) ? raw : getSkillsDisplay();
}

/** Normalize the world's base NPC attack, falling back to valid defaults. */
export function normalizeBaseNpcAttack(raw) {
  const definitions = getParameterDefinitions();
  const parameterIds = new Set(definitions.map(definition => definition.id));
  const defaults = getDefaultSkills();
  const skillIds = new Set(defaults.map(skill => skill.id));
  const fallbackParameterId = parameterIds.has("str")
    ? "str"
    : definitions[0]?.id ?? "";
  const fallbackSkillId = skillIds.has("default-melee")
    ? "default-melee"
    : defaults.find(skill => skill.weaponDefault === "melee")?.id ?? "";
  const rawParameterId = raw?.parameterId === undefined
    ? fallbackParameterId
    : String(raw.parameterId ?? "");
  const rawSkillId = raw?.skillId === undefined
    ? fallbackSkillId
    : String(raw.skillId ?? "");
  return {
    name: String(raw?.name ?? "").trim() || DEFAULT_BASE_NPC_ATTACK.name,
    parameterId: parameterIds.has(rawParameterId) ? rawParameterId : fallbackParameterId,
    skillId: rawSkillId === "" || skillIds.has(rawSkillId) ? rawSkillId : fallbackSkillId,
    damage: String(raw?.damage ?? "").trim() || DEFAULT_BASE_NPC_ATTACK.damage
  };
}

/** @returns {{name: string, parameterId: string, skillId: string, damage: string}} */
export function getBaseNpcAttack() {
  return normalizeBaseNpcAttack(
    game.settings.get(SYSTEM_ID, SETTING_KEYS.BASE_NPC_ATTACK)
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
