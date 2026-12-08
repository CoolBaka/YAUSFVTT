import { getParameterDefinitions } from "../settings.mjs";
import { parameterMaximum, parameterMinimum } from "../rules/parameters.mjs";

/** Localized fallback label for one parameter definition. */
export function parameterLabel(definition) {
  if (definition?.kind === "base") {
    if (definition.label?.trim()) return definition.label.trim();
    return game.i18n.localize(`YAUS.Parameters.${definition.id}.label`);
  }
  return definition?.label?.trim() || definition?.id || "";
}

/** Localized fallback abbreviation for one parameter definition. */
export function parameterAbbreviation(definition) {
  if (definition?.kind === "base") {
    if (definition.abbreviation?.trim()) return definition.abbreviation.trim();
    return game.i18n.localize(`YAUS.Parameters.${definition.id}.abbr`);
  }
  return definition?.abbreviation?.trim() || parameterLabel(definition);
}

export function getParameterDefinition(id) {
  return getParameterDefinitions().find(definition => definition.id === id);
}

export function parameterView(actor, definition) {
  const value = Number(actor.system.parameters?.[definition.id]);
  return {
    ...definition,
    value: Number.isFinite(value) ? value : parameterMinimum(definition),
    min: parameterMinimum(definition),
    normalMax: parameterMaximum(definition),
    label: parameterLabel(definition),
    abbreviation: parameterAbbreviation(definition)
  };
}
