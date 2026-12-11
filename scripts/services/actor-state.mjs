import {
  getAdvancementMultiplier,
  getParameterDefinitions,
  getParameterLimit
} from "../settings.mjs";
import { advancementPhase, paymentTarget } from "../rules/advancement.mjs";
import { YausRuleError } from "../rules/errors.mjs";
import {
  parameterMaximum,
  parameterMinimum,
  readParameterValue
} from "../rules/parameters.mjs";

export function assertCanEdit(actor) {
  if (!actor || (!actor.isOwner && !game.user.isGM)) {
    throw new YausRuleError("noPermission");
  }
}

export function assertGM() {
  if (!game.user.isGM) throw new YausRuleError("gmOnly");
}

export function currentPhase(actor) {
  return advancementPhase(actor.system.creation);
}

export function currentMultiplier() {
  return getAdvancementMultiplier();
}

export function plainSkills(actor) {
  const skills = actor.system.toObject().skills;
  return Array.isArray(skills) ? skills.map(skill => ({ ...skill })) : [];
}

export function plainParameters(actor) {
  return { ...actor.system.toObject().parameters };
}

export function findSkill(actor, skillId) {
  return plainSkills(actor).find(skill => skill.id === skillId) ?? null;
}

export function definitionFor(id) {
  return getParameterDefinitions().find(definition => definition.id === id) ?? null;
}

export function parameterValue(actor, definition) {
  return readParameterValue(actor.system.parameters, definition);
}

export function paymentFor(actor, type) {
  const phase = currentPhase(actor);
  return {
    phase,
    ...paymentTarget(phase, type)
  };
}

export function availablePayment(actor, path) {
  return path === "experience"
    ? Number(actor.system.experience)
    : Number(foundry.utils.getProperty(actor.system, path));
}

export function paymentUpdate(path, amount) {
  return { [`system.${path}`]: amount };
}

export function assertSufficientFunds(actor, path, cost) {
  const available = availablePayment(actor, path);
  if (cost > available) {
    throw new YausRuleError("insufficientFunds", { cost, available });
  }
}

export function assertNormalRange(definition, value) {
  const min = parameterMinimum(definition);
  const max = parameterMaximum(definition, getParameterLimit());
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new YausRuleError("parameterOutOfRange", { min, max });
  }
}

export function professionalCount(skills, excludeId = null) {
  return skills.filter(skill => {
    return skill.professional && skill.level > 0 && skill.id !== excludeId;
  }).length;
}

export function ensureSkillName(name) {
  const clean = String(name ?? "").trim();
  if (!clean) throw new YausRuleError("skillNameRequired");
  return clean;
}

export function numericInteger(value, field, { min = 0 } = {}) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min) {
    throw new YausRuleError("invalidNumber", { field });
  }
  return number;
}

export function newId(prefix) {
  return `${prefix}_${foundry.utils.randomID(12)}`;
}

export function notifyError(error) {
  console.error("YAUS |", error);
  if (error instanceof YausRuleError) {
    const key = `YAUS.Errors.${error.code}`;
    ui.notifications.error(game.i18n.format(key, error.data));
  } else {
    ui.notifications.error(game.i18n.localize("YAUS.Errors.unexpected"));
  }
}
