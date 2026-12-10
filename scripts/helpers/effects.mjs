import {
  EFFECT_CATEGORIES,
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

export function effectTargetOptions(definitions = getParameterDefinitions()) {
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
  return [...parameters, ...stats, ...variables];
}

export function effectTargetLabel(target, definitions = getParameterDefinitions()) {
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
  return target || "";
}

export function signedEffectValue(value) {
  const number = Number(value) || 0;
  if (number > 0) return `+${number}`;
  if (number < 0) return `−${Math.abs(number)}`;
  return "0";
}

export function effectRows(effects, definitions = getParameterDefinitions()) {
  return normalizeEffects(effects).map(effect => ({
    ...effect,
    label: effectTargetLabel(effect.target, definitions),
    valueText: signedEffectValue(effect.value)
  }));
}

export function summarizeEffects(effects, definitions = getParameterDefinitions()) {
  return effectRows(effects, definitions)
    .map(effect => `${effect.valueText} ${effect.label}`)
    .join("; ");
}
