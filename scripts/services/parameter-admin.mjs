import { COLOR_THEME_PRESET_IDS } from "../helpers/color-presets.mjs";
import {
  ACTOR_TYPES,
  DEFAULT_ITEM_TYPE_ICONS,
  ITEM_TYPES,
  MAX_BORDER_WIDTH,
  isValidFont,
  isValidItemIcon
} from "../config.mjs";
import {
  DEFAULT_ACTION_OVERLAY_THEME,
  DEFAULT_CHAT_THEME,
  DEFAULT_DIALOG_THEME,
  DEFAULT_THEME
} from "../rules/parameters.mjs";
import { YausRuleError } from "../rules/errors.mjs";
import {
  parameterRemovalRefund,
  paymentTarget
} from "../rules/advancement.mjs";
import {
  readParameterValue,
  validateParameterDefinitions
} from "../rules/parameters.mjs";
import {
  SETTING_KEYS,
  DEFAULT_BASE_NPC_ATTACK,
  SKILLS_DISPLAY_MODES,
  getActionOverlayTheme,
  getAdvancementMultiplier,
  getBaseNpcAttack,
  getBattlefieldMode,
  getChatTheme,
  getColorThemePreset,
  getInterfaceStyle,
  getDefaultTheme,
  getDefaultSkills,
  getDialogTheme,
  getDefenseBase,
  getFistsDamageFormula,
  getMaxEquippedArmor,
  getDifficultyPresets,
  getItemTypeIcons,
  getNpcPoolOffsets,
  getParameterDefinitions,
  getParameterLimit,
  getProfessionalSkillLimit,
  getSkillsDisplay,
  getStartingParameterPoints,
  getStartingSkillPoints,
  getInjuryCheckMode,
  getInjuryCheckStatic,
  getInjuryThresholdMode,
  getInjuryThresholdStatic,
  getStressThresholdMode,
  getStressPenalty,
  getFatePenaltyMode,
  getCritExp,
  getCritFailExp,
  getCritExpCooldownMinutes,
  getHighStressIconEnabled,
  getHighStressIcon,
  resolveFistsDamageFormula
} from "../settings.mjs";
import {
  assertGM,
  availablePayment,
  currentPhase,
  newId,
  paymentUpdate,
  plainParameters
} from "./actor-state.mjs";

function requireLabel(label) {
  const clean = String(label ?? "").trim();
  if (!clean) throw new YausRuleError("missingLabel");
  return clean;
}

function clampInt(value, min, max, code = "invalidNumber") {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new YausRuleError(code);
  }
  return number;
}

function checked(value) {
  return value === true || value === "true" || value === "on" || value === 1;
}

/** Validate and normalize the four base NPC attack fields. */
function normalizeBaseNpcAttackInput(values = {}, fallback = getBaseNpcAttack()) {
  const name = values.name === undefined
    ? fallback.name
    : String(values.name ?? "").trim();
  if (!name) throw new YausRuleError("missingAttackName");

  const parameterId = values.parameterId === undefined
    ? fallback.parameterId
    : String(values.parameterId ?? "");
  if (!getParameterDefinitions().some(definition => definition.id === parameterId)) {
    throw new YausRuleError("unknownParameter");
  }

  const skillId = values.skillId === undefined
    ? fallback.skillId
    : String(values.skillId ?? "");
  if (skillId && !getDefaultSkills().some(skill => skill.id === skillId)) {
    throw new YausRuleError("unknownSkill");
  }

  const rawDamage = values.damage === undefined
    ? fallback.damage
    : String(values.damage ?? "").trim();
  const damage = rawDamage || DEFAULT_BASE_NPC_ATTACK.damage;
  if (
    damage.length > 120
    || (typeof Roll !== "undefined" && !Roll.validate(damage))
  ) {
    throw new YausRuleError("invalidFormula");
  }
  return { name, parameterId, skillId, damage };
}

/** Persist only the base NPC attack fields. */
export async function saveBaseNpcAttackSettings(values = {}) {
  assertGM();
  const baseNpcAttack = normalizeBaseNpcAttackInput(values);
  await game.settings.set("yaus", SETTING_KEYS.BASE_NPC_ATTACK, baseNpcAttack);
  return baseNpcAttack;
}

function validateDefinitionList(definitions) {
  const errors = validateParameterDefinitions(definitions);
  if (errors.length) throw new YausRuleError(errors[0]);
}

async function persistDefinitions(definitions) {
  validateDefinitionList(definitions);
  assertGM();
  await game.settings.set("yaus", SETTING_KEYS.PARAMETER_DEFINITIONS, definitions);
  return getParameterDefinitions();
}

/** Add a GM-defined parameter and materialize level 0 on every existing actor. */
export async function createParameter({ label, abbreviation = "", max = null, excludeFromNpc = false }) {
  assertGM();
  const definitions = getParameterDefinitions();
  const cleanLabel = requireLabel(label);
  const limit = getParameterLimit();
  const cleanMax = clampInt(max ?? limit, 1, limit, "invalidMax");
  let id;
  do {
    id = newId("param");
  } while (definitions.some(definition => definition.id === id));

  const definition = {
    id,
    kind: "additional",
    label: cleanLabel,
    abbreviation: String(abbreviation ?? "").trim(),
    max: cleanMax,
    excludeFromNpc: Boolean(excludeFromNpc)
  };
  await persistDefinitions([...definitions, definition]);

  for (const actor of game.actors) {
    if (!ACTOR_TYPES.includes(actor.type)) continue;
    if (actor.system.parameters?.[id] !== undefined) continue;
    const parameters = plainParameters(actor);
    parameters[id] = 0;
    await actor.update({ "system.parameters": parameters });
  }
  return definition;
}

/**
 * Edit a parameter definition. Base parameters accept label/abbreviation only.
 */
export async function updateParameter(id, patch = {}) {
  assertGM();
  const definitions = getParameterDefinitions();
  const index = definitions.findIndex(definition => definition.id === id);
  if (index < 0) throw new YausRuleError("unknownParameter");
  const current = definitions[index];
  const next = { ...current };

  if (patch.label !== undefined) next.label = String(patch.label ?? "").trim();
  if (patch.abbreviation !== undefined) next.abbreviation = String(patch.abbreviation ?? "").trim();

  if (current.kind === "additional") {
    if (patch.label !== undefined && !next.label) throw new YausRuleError("missingLabel");
    if (patch.max !== undefined) {
      const max = clampInt(patch.max, 1, getParameterLimit(), "invalidMax");
      for (const actor of game.actors) {
        if (!ACTOR_TYPES.includes(actor.type)) continue;
        if (readParameterValue(actor.system.parameters, current) > max) {
          throw new YausRuleError("maxBelowActorValue", { actor: actor.name, max });
        }
      }
      next.max = max;
    }
    if (patch.excludeFromNpc !== undefined) {
      next.excludeFromNpc = Boolean(patch.excludeFromNpc);
    }
  } else {
    next.max = 6;
    next.excludeFromNpc = false;
  }

  const copy = definitions.map(definition => definition.id === id ? next : definition);
  await persistDefinitions(copy);
  return next;
}

/**
 * Remove an additional parameter globally, refunding characters first and
 * deleting the definition only after all actor updates succeed.
 */
export async function removeParameter(id) {
  assertGM();
  const definitions = getParameterDefinitions();
  const definition = definitions.find(entry => entry.id === id);
  if (!definition) throw new YausRuleError("unknownParameter");
  if (definition.kind === "base") throw new YausRuleError("cannotRemoveBase");

  for (const actor of game.actors) {
    if (!ACTOR_TYPES.includes(actor.type)) continue;
    const value = readParameterValue(actor.system.parameters, definition);
    const parameters = plainParameters(actor);
    parameters[id] = new foundry.data.operators.ForcedDeletion();
    const update = { "system.parameters": parameters };

    if (actor.type === "character" && value > 0) {
      const phase = currentPhase(actor);
      const refund = parameterRemovalRefund(value, {
        phase,
        multiplier: getAdvancementMultiplier()
      });
      const target = paymentTarget(phase, "parameter");
      Object.assign(update, paymentUpdate(
        target.path,
        availablePayment(actor, target.path) + refund
      ));
    }
    await actor.update(update);
  }

  const next = definitions.filter(entry => entry.id !== id);
  await persistDefinitions(next);
}

/**
 * Persist the general GM settings form. Validation happens before any setting
 * is changed; each setting is then written through native Foundry settings.
 */
export async function saveGeneralSettings(values) {
  assertGM();
  const multiplier = clampInt(values.advancementMultiplier, 1, 3, "invalidMultiplier");
  const weak = clampInt(values.weak, 0, 999);
  const normal = clampInt(values.normal, 0, 999);
  const strong = clampInt(values.strong, 0, 999);
  const defenseBase = clampInt(values.defenseBase, 0, 99);
  const startingParameterPoints = clampInt(values.startingParameterPoints, 0, 999);
  const startingSkillPoints = clampInt(values.startingSkillPoints, 0, 999);
  const maxEquippedArmor = clampInt(
    values.maxEquippedArmor ?? getMaxEquippedArmor(),
    0,
    99
  );
  const parameterLimit = clampInt(values.parameterLimit ?? getParameterLimit(), 1, 99);
  const professionalSkillLimit = clampInt(
    values.professionalSkillLimit ?? getProfessionalSkillLimit(),
    0,
    99
  );
  const injuryCheckMode = ["half", "quarter", "static"].includes(values.injuryCheckMode)
    ? values.injuryCheckMode
    : getInjuryCheckMode();
  const injuryCheckStatic = clampInt(
    values.injuryCheckStatic ?? getInjuryCheckStatic(),
    0,
    9999
  );
  const injuryThresholdMode = ["half", "quarter", "static"].includes(values.injuryThresholdMode)
    ? values.injuryThresholdMode
    : getInjuryThresholdMode();
  const injuryThresholdStatic = clampInt(
    values.injuryThresholdStatic ?? getInjuryThresholdStatic(),
    0,
    9999
  );
  const stressThresholdMode = ["half", "threeQuarters"].includes(values.stressThresholdMode)
    ? values.stressThresholdMode
    : getStressThresholdMode();
  const stressPenalty = clampInt(values.stressPenalty ?? getStressPenalty(), 0, 99);
  const fatePenaltyMode = ["always", "progressive"].includes(values.fatePenaltyMode)
    ? values.fatePenaltyMode
    : getFatePenaltyMode();
  const highStressIconEnabled = values.highStressIconEnabled === undefined
    ? getHighStressIconEnabled()
    : checked(values.highStressIconEnabled);
  const highStressIcon = String(
    values.highStressIcon ?? getHighStressIcon()
  ).trim() || getHighStressIcon();
  const critExp = clampInt(values.critExp ?? getCritExp(), 0, 999999);
  const critFailExp = clampInt(values.critFailExp ?? getCritFailExp(), 0, 999999);
  const critExpCooldownMinutes = clampInt(
    values.critExpCooldownMinutes ?? getCritExpCooldownMinutes(),
    0,
    999999
  );
  const fistsDamageFormula = String(
    values.fistsDamageFormula ?? getFistsDamageFormula()
  ).trim() || getFistsDamageFormula();
  if (
    fistsDamageFormula.length > 120
    || (typeof Roll !== "undefined"
      && !Roll.validate(resolveFistsDamageFormula(fistsDamageFormula, 1, 1)))
  ) {
    throw new YausRuleError("invalidFormula");
  }
  const skillsDisplay = SKILLS_DISPLAY_MODES.includes(values.skillsDisplay)
    ? values.skillsDisplay
    : getSkillsDisplay();
  const baseNpcAttack = normalizeBaseNpcAttackInput({
    name: values.baseNpcAttackName,
    parameterId: values.baseNpcAttackParameter,
    skillId: values.baseNpcAttackSkill,
    damage: values.baseNpcAttackDamage
  });
  const currentDifficulties = getDifficultyPresets();
  const difficulties = Object.fromEntries(
    Object.entries(currentDifficulties).map(([id, fallback]) => [
      id,
      clampInt(values.difficulties?.[id] ?? fallback, 0, 999)
    ])
  );

  const font = isValidFont(values.font) ? values.font : DEFAULT_THEME.font;
  const color = /^#[0-9a-f]{6}$/i;
  const textColor = color.test(values.textColor) ? values.textColor : DEFAULT_THEME.textColor;
  const backgroundColor = color.test(values.backgroundColor)
    ? values.backgroundColor
    : DEFAULT_THEME.backgroundColor;
  const backgroundOpacity = clampInt(
    values.backgroundColorOpacity ?? DEFAULT_THEME.backgroundOpacity,
    0,
    100
  );
  const nameFieldBackground = color.test(values.nameFieldBackground)
    ? values.nameFieldBackground
    : DEFAULT_THEME.nameFieldBackground;
  const borderColor = color.test(values.borderColor)
    ? values.borderColor
    : DEFAULT_THEME.borderColor;
  const borderWidth = clampInt(
    values.borderWidth ?? DEFAULT_THEME.borderWidth,
    0,
    MAX_BORDER_WIDTH
  );
  const borderOpacity = clampInt(
    values.borderOpacity ?? DEFAULT_THEME.borderOpacity,
    0,
    100
  );
  const inventoryBackground = color.test(values.inventoryBackground)
    ? values.inventoryBackground
    : DEFAULT_THEME.inventoryBackground;
  const inventoryHeaderBackground = color.test(values.inventoryHeaderBackground)
    ? values.inventoryHeaderBackground
    : DEFAULT_THEME.inventoryHeaderBackground;
  const inventoryBorderColor = color.test(values.inventoryBorderColor)
    ? values.inventoryBorderColor
    : DEFAULT_THEME.inventoryBorderColor;
  const positiveColor = color.test(values.positiveColor)
    ? values.positiveColor
    : DEFAULT_THEME.positiveColor;
  const negativeColor = color.test(values.negativeColor)
    ? values.negativeColor
    : DEFAULT_THEME.negativeColor;
  const stressColor = color.test(values.stressColor)
    ? values.stressColor
    : DEFAULT_THEME.stressColor;
  const featureIconColor = color.test(values.featureIconColor)
    ? values.featureIconColor
    : DEFAULT_THEME.featureIconColor;
  const featureIconOpacity = clampInt(
    values.featureIconOpacity ?? DEFAULT_THEME.featureIconOpacity,
    0,
    100
  );
  const panelBorders = values.panelBorders === undefined
    ? DEFAULT_THEME.panelBorders
    : checked(values.panelBorders);
  const itemIcons = Object.fromEntries(ITEM_TYPES.map(type => {
    const candidate = values.itemIcons?.[type];
    return [
      type,
      isValidItemIcon(type, candidate) ? candidate : DEFAULT_ITEM_TYPE_ICONS[type]
    ];
  }));
  const interfaceStyle = ["classic", "caseFile"].includes(values.interfaceStyle)
    ? values.interfaceStyle : getInterfaceStyle();
  const currentOverlay = getActionOverlayTheme(interfaceStyle);
  const overlayTheme = Object.fromEntries(
    Object.entries(DEFAULT_ACTION_OVERLAY_THEME).map(([key, fallback]) => {
      const candidate = values.overlayTheme?.[key];
      if (key.endsWith("Opacity")) {
        return [key, clampInt(candidate ?? currentOverlay[key] ?? fallback, 0, 100)];
      }
      return [
        key,
        color.test(candidate) ? candidate : currentOverlay[key] ?? fallback
      ];
    })
  );
  const currentDialog = getDialogTheme(interfaceStyle);
  const dialogTheme = Object.fromEntries(
    Object.entries(DEFAULT_DIALOG_THEME).map(([key, fallback]) => {
      const candidate = values.dialogTheme?.[key];
      if (key.endsWith("Opacity")) {
        return [key, clampInt(candidate ?? currentDialog[key] ?? fallback, 0, 100)];
      }
      return [
        key,
        color.test(candidate) ? candidate : currentDialog[key] ?? fallback
      ];
    })
  );
  const currentChat = getChatTheme(interfaceStyle);
  const chatTheme = Object.fromEntries(
    Object.entries(DEFAULT_CHAT_THEME).map(([key, fallback]) => {
      const candidate = values.chatTheme?.[key];
      if (key === "font") {
        return [key, isValidFont(candidate) ? candidate : currentChat.font];
      }
      if (key.endsWith("Opacity")) {
        return [key, clampInt(candidate ?? currentChat[key] ?? fallback, 0, 100)];
      }
      return [
        key,
        color.test(candidate) ? candidate : currentChat[key] ?? fallback
      ];
    })
  );
  const requestedPreset = String(values.colorThemePreset ?? getColorThemePreset(interfaceStyle));
  const colorThemePreset = COLOR_THEME_PRESET_IDS.includes(requestedPreset) ? requestedPreset : "custom";
  const battlefieldMode = ["floating", "fixed"].includes(values.battlefieldMode)
    ? values.battlefieldMode
    : getBattlefieldMode();

  await game.settings.set("yaus", SETTING_KEYS.ADVANCEMENT_MULTIPLIER, multiplier);
  await game.settings.set("yaus", SETTING_KEYS.NPC_POOL_OFFSETS, { weak, normal, strong });
  await game.settings.set("yaus", SETTING_KEYS.DEFENSE_BASE, defenseBase);
  await game.settings.set("yaus", SETTING_KEYS.STARTING_PARAMETER_POINTS, startingParameterPoints);
  await game.settings.set("yaus", SETTING_KEYS.STARTING_SKILL_POINTS, startingSkillPoints);
  await game.settings.set("yaus", SETTING_KEYS.MAX_EQUIPPED_ARMOR, maxEquippedArmor);
  await game.settings.set("yaus", SETTING_KEYS.PARAMETER_LIMIT, parameterLimit);
  await game.settings.set(
    "yaus",
    SETTING_KEYS.PROFESSIONAL_SKILL_LIMIT,
    professionalSkillLimit
  );
  await game.settings.set("yaus", SETTING_KEYS.INJURY_CHECK_MODE, injuryCheckMode);
  await game.settings.set("yaus", SETTING_KEYS.INJURY_CHECK_STATIC, injuryCheckStatic);
  await game.settings.set("yaus", SETTING_KEYS.INJURY_THRESHOLD_MODE, injuryThresholdMode);
  await game.settings.set("yaus", SETTING_KEYS.INJURY_THRESHOLD_STATIC, injuryThresholdStatic);
  await game.settings.set("yaus", SETTING_KEYS.STRESS_THRESHOLD_MODE, stressThresholdMode);
  await game.settings.set("yaus", SETTING_KEYS.STRESS_PENALTY, stressPenalty);
  await game.settings.set("yaus", SETTING_KEYS.FATE_PENALTY_MODE, fatePenaltyMode);
  await game.settings.set("yaus", SETTING_KEYS.HIGH_STRESS_ICON_ENABLED, highStressIconEnabled);
  await game.settings.set("yaus", SETTING_KEYS.HIGH_STRESS_ICON, highStressIcon);
  await game.settings.set("yaus", SETTING_KEYS.CRIT_EXP, critExp);
  await game.settings.set("yaus", SETTING_KEYS.CRIT_FAIL_EXP, critFailExp);
  await game.settings.set("yaus", SETTING_KEYS.CRIT_EXP_COOLDOWN, critExpCooldownMinutes);
  await game.settings.set("yaus", SETTING_KEYS.FISTS_DAMAGE_FORMULA, fistsDamageFormula);
  await game.settings.set("yaus", SETTING_KEYS.SKILLS_DISPLAY, skillsDisplay);
  await game.settings.set("yaus", SETTING_KEYS.BASE_NPC_ATTACK, baseNpcAttack);
  await game.settings.set("yaus", SETTING_KEYS.DIFFICULTY_PRESETS, difficulties);
  await game.settings.set("yaus", SETTING_KEYS.ITEM_TYPE_ICONS, itemIcons);
  await game.settings.set("yaus", SETTING_KEYS.BATTLEFIELD_MODE, battlefieldMode);
  const defaultTheme = {
    font,
    textColor,
    backgroundColor,
    backgroundOpacity,
    nameFieldBackground,
    borderColor,
    borderWidth,
    borderOpacity,
    panelBorders,
    inventoryBackground,
    inventoryHeaderBackground,
    inventoryBorderColor,
    positiveColor,
    negativeColor,
    stressColor,
    featureIconColor,
    featureIconOpacity
  };

  if (interfaceStyle === "caseFile") {
    await game.settings.set("yaus", SETTING_KEYS.CASE_FILE_APPEARANCE, {
      defaultTheme, actionOverlayTheme: overlayTheme, chatTheme, dialogTheme, colorThemePreset
    });
  } else {
    await game.settings.set("yaus", SETTING_KEYS.ACTION_OVERLAY_THEME, overlayTheme);
    await game.settings.set("yaus", SETTING_KEYS.CHAT_THEME, chatTheme);
    await game.settings.set("yaus", SETTING_KEYS.DIALOG_THEME, dialogTheme);
    await game.settings.set("yaus", SETTING_KEYS.COLOR_THEME_PRESET, colorThemePreset);
    await game.settings.set("yaus", SETTING_KEYS.DEFAULT_THEME, defaultTheme);
  }
  if (interfaceStyle !== getInterfaceStyle()) {
    await game.settings.set("yaus", SETTING_KEYS.INTERFACE_STYLE, interfaceStyle);
  }
}

/** Snapshot for the settings application. */
export function settingsSnapshot() {
  const theme = getDefaultTheme();
  const offsets = getNpcPoolOffsets();
  return {
    definitions: getParameterDefinitions(),
    advancementMultiplier: getAdvancementMultiplier(),
    weak: offsets.weak,
    normal: offsets.normal,
    strong: offsets.strong,
    defenseBase: getDefenseBase(),
    startingParameterPoints: getStartingParameterPoints(),
    startingSkillPoints: getStartingSkillPoints(),
    maxEquippedArmor: getMaxEquippedArmor(),
    parameterLimit: getParameterLimit(),
    professionalSkillLimit: getProfessionalSkillLimit(),
    injuryCheckMode: getInjuryCheckMode(),
    injuryCheckStatic: getInjuryCheckStatic(),
    injuryThresholdMode: getInjuryThresholdMode(),
    injuryThresholdStatic: getInjuryThresholdStatic(),
    stressThresholdMode: getStressThresholdMode(),
    stressPenalty: getStressPenalty(),
    fatePenaltyMode: getFatePenaltyMode(),
    highStressIconEnabled: getHighStressIconEnabled(),
    highStressIcon: getHighStressIcon(),
    critExp: getCritExp(),
    critFailExp: getCritFailExp(),
    critExpCooldownMinutes: getCritExpCooldownMinutes(),
    fistsDamageFormula: getFistsDamageFormula(),
    skillsDisplay: getSkillsDisplay(),
    baseNpcAttack: getBaseNpcAttack(),
    difficulties: getDifficultyPresets(),
    font: theme.font,
    textColor: theme.textColor,
    backgroundColor: theme.backgroundColor,
    backgroundColorOpacity: theme.backgroundOpacity,
    nameFieldBackground: theme.nameFieldBackground,
    borderColor: theme.borderColor,
    borderWidth: theme.borderWidth,
    borderOpacity: theme.borderOpacity,
    panelBorders: theme.panelBorders,
    inventoryBackground: theme.inventoryBackground,
    inventoryHeaderBackground: theme.inventoryHeaderBackground,
    inventoryBorderColor: theme.inventoryBorderColor,
    positiveColor: theme.positiveColor,
    negativeColor: theme.negativeColor,
    stressColor: theme.stressColor,
    featureIconColor: theme.featureIconColor,
    featureIconOpacity: theme.featureIconOpacity,
    overlayTheme: getActionOverlayTheme(),
    battlefieldMode: getBattlefieldMode(),
    chatTheme: getChatTheme(),
    dialogTheme: getDialogTheme(),
    colorThemePreset: getColorThemePreset(),
    defaultSkills: getDefaultSkills(),
    itemIcons: getItemTypeIcons()
  };
}
