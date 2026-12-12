import {
  EFFECT_ATTACK_TYPES,
  EFFECT_CATEGORIES,
  EFFECT_EVENT_TARGETS,
  EFFECT_SKILL_MODES,
  EFFECT_STAT_TARGETS,
  EFFECT_VARIABLE_TARGETS,
  normalizeEffects
} from "../rules/effects.mjs";
import { getParameterDefinitions } from "../settings.mjs";
import { parameterAbbreviation, parameterLabel } from "./parameters.mjs";

export function effectCategoryOptions() {
  return EFFECT_CATEGORIES.map(id => ({
    id,
    label: game.i18n.localize(`YAUS.EffectCategory.${id}`)
  }));
}

export function effectAttackTypeOptions() {
  return EFFECT_ATTACK_TYPES.map(id => ({
    id,
    label: game.i18n.localize(`YAUS.EffectAttackType.${id}`)
  }));
}

export function effectSkillModeOptions() {
  return EFFECT_SKILL_MODES.map(id => ({
    id,
    label: game.i18n.localize(`YAUS.EffectSkillMode.${id}`)
  }));
}

export function effectTargetOptions(definitions = getParameterDefinitions(), skills = []) {
  const parameters = definitions.map(definition => ({
    value: `parameter.${definition.id}`,
    category: "parameter",
    label: `${parameterLabel(definition)} (${parameterAbbreviation(definition)})`
  }));
  const stats = EFFECT_STAT_TARGETS.map(target => ({
    value: `stat.${target.id}`,
    category: "stat",
    label: game.i18n.localize(target.labelKey)
  }));
  const variables = EFFECT_VARIABLE_TARGETS.map(target => ({
    value: `variable.${target.id}`,
    category: "variable",
    label: game.i18n.localize(target.labelKey)
  }));
  const skillTargets = Array.from(skills ?? []).map(skill => {
    const level = Number(skill?.level);
    return {
      value: `skill.${skill.id}`,
      category: "skill",
      label: Number.isFinite(level) ? `${skill.name} (${level})` : String(skill.name ?? skill.id)
    };
  });
  const events = EFFECT_EVENT_TARGETS.map(target => ({
    value: `event.${target.id}`,
    category: "event",
    label: game.i18n.localize(target.labelKey)
  }));
  return [...parameters, ...stats, ...variables, ...skillTargets, ...events];
}

export function effectTargetLabel(target, definitions = getParameterDefinitions(), skills = []) {
  const [category, ...parts] = String(target ?? "").split(".");
  const id = parts.join(".");
  if (category === "parameter") {
    const definition = definitions.find(entry => entry.id === id);
    return definition ? parameterLabel(definition) : id;
  }
  if (category === "stat") {
    const targetDefinition = EFFECT_STAT_TARGETS.find(entry => entry.id === id);
    return targetDefinition ? game.i18n.localize(targetDefinition.labelKey) : id;
  }
  if (category === "variable") {
    const targetDefinition = EFFECT_VARIABLE_TARGETS.find(entry => entry.id === id);
    return targetDefinition ? game.i18n.localize(targetDefinition.labelKey) : id;
  }
  if (category === "skill") {
    const skill = Array.from(skills ?? []).find(entry => entry.id === id);
    return skill ? skill.name : id;
  }
  if (category === "event") {
    const targetDefinition = EFFECT_EVENT_TARGETS.find(entry => entry.id === id);
    return targetDefinition ? game.i18n.localize(targetDefinition.labelKey) : id;
  }
  return target || "";
}

export function signedEffectValue(value) {
  const number = Number(value) || 0;
  if (number > 0) return `+${number}`;
  if (number < 0) return `−${Math.abs(number)}`;
  return "0";
}

export function effectRows(effects, definitions = getParameterDefinitions(), level = null, skills = []) {
  const skillLevel = Number.isFinite(Number(level)) ? Math.max(0, Math.trunc(Number(level))) : null;
  return normalizeEffects(effects).map(effect => {
    const perLevel = Boolean(effect.perLevel);
    const value = perLevel && skillLevel !== null ? effect.value * skillLevel : effect.value;
    const targetLabel = effectTargetLabel(effect.target, definitions, skills);
    let label = targetLabel;
    let valueText = signedEffectValue(value);
    if (effect.category === "onHit" || effect.category === "onBeingHit") {
      label = `${targetLabel} (${game.i18n.localize(`YAUS.EffectCategory.${effect.category}`)}, ${game.i18n.localize(`YAUS.EffectAttackType.${effect.attackType ?? "any"}`)})`;
    } else if (effect.category === "skill") {
      if (effect.mode === "limitMax") {
        valueText = game.i18n.format("YAUS.Effects.MaxValue", { value });
      } else {
        label = `${targetLabel} (${game.i18n.localize(`YAUS.EffectSkillMode.${effect.mode ?? "changeLevel"}`)})`;
      }
    }
    return {
      ...effect,
      value,
      baseValue: effect.value,
      perLevel,
      perLevelLabel: perLevel ? game.i18n.localize("YAUS.Effects.PerLevel") : "",
      label,
      valueText
    };
  });
}

export function summarizeEffects(effects, definitions = getParameterDefinitions(), level = null, skills = []) {
  return effectRows(effects, definitions, level, skills)
    .map(effect => `${effect.valueText} ${effect.label}${effect.perLevel ? ` (${effect.perLevelLabel})` : ""}`)
    .join("; ");
}
