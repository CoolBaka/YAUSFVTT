import { isValidFont } from "../config.mjs";
import { DEFAULT_THEME } from "../rules/parameters.mjs";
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
  getAdvancementMultiplier,
  getDefaultTheme,
  getDefenseBase,
  getDifficultyPresets,
  getNpcPoolOffsets,
  getParameterDefinitions,
  getStartingParameterPoints,
  getStartingSkillPoints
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
export async function createParameter({ label, abbreviation = "", max = 6, excludeFromNpc = false }) {
  assertGM();
  const definitions = getParameterDefinitions();
  const cleanLabel = requireLabel(label);
  const cleanMax = clampInt(max, 1, 6, "invalidMax");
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
    if (!["character", "npc"].includes(actor.type)) continue;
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
      const max = clampInt(patch.max, 1, 6, "invalidMax");
      for (const actor of game.actors) {
        if (!["character", "npc"].includes(actor.type)) continue;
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
    if (!["character", "npc"].includes(actor.type)) continue;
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

  await game.settings.set("yaus", SETTING_KEYS.ADVANCEMENT_MULTIPLIER, multiplier);
  await game.settings.set("yaus", SETTING_KEYS.NPC_POOL_OFFSETS, { weak, normal, strong });
  await game.settings.set("yaus", SETTING_KEYS.DEFENSE_BASE, defenseBase);
  await game.settings.set("yaus", SETTING_KEYS.STARTING_PARAMETER_POINTS, startingParameterPoints);
  await game.settings.set("yaus", SETTING_KEYS.STARTING_SKILL_POINTS, startingSkillPoints);
  await game.settings.set("yaus", SETTING_KEYS.DIFFICULTY_PRESETS, difficulties);
  await game.settings.set("yaus", SETTING_KEYS.DEFAULT_THEME, {
    font,
    textColor,
    backgroundColor
  });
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
    difficulties: getDifficultyPresets(),
    font: theme.font,
    textColor: theme.textColor,
    backgroundColor: theme.backgroundColor
  };
}
