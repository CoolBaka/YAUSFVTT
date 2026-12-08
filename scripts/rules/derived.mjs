import {
  parameterMaximum,
  parameterMinimum,
  readParameterValue
} from "./parameters.mjs";
import { YausRuleError } from "./errors.mjs";

function finiteNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function value(id, definitions, parameters) {
  const definition = definitions.find(entry => entry.id === id);
  if (!definition) return 0;
  return readParameterValue(parameters, definition);
}

/**
 * Compute all derived attributes for an actor.
 *
 * @param {object} input
 * @param {object[]} input.definitions Current parameter definitions.
 * @param {Record<string, number>} input.parameters Dynamic parameter values.
 * @param {object} [input.modifiers]
 * @param {number} [input.defenseBase]
 * @returns {{healthMax: number, stressMax: number, defense: number, initiative: number}}
 */
export function computeDerived({
  definitions,
  parameters = {},
  modifiers = {},
  defenseBase = 9
}) {
  if (!Array.isArray(definitions)) throw new YausRuleError("invalidDefinitions");
  const base = finiteNumber(defenseBase, 9);
  const str = value("str", definitions, parameters);
  const agi = value("agi", definitions, parameters);
  const will = value("will", definitions, parameters);
  const mind = value("mind", definitions, parameters);

  const healthModifier = finiteNumber(modifiers.health, 0);
  const stressModifier = finiteNumber(modifiers.stress, 0);
  const defenseModifier = finiteNumber(modifiers.defense, 0);
  const initiativeModifier = finiteNumber(modifiers.initiative, 0);

  return {
    healthMax: 10 + str + will + healthModifier,
    stressMax: 10 + (2 * will) + stressModifier,
    defense: Math.floor(base + ((agi + mind) / 2) + defenseModifier),
    initiative: agi + mind + initiativeModifier
  };
}

/**
 * Clamp helper used by normal controls, never by GM override paths.
 */
export function normalParameterBounds(definition) {
  return {
    min: parameterMinimum(definition),
    max: parameterMaximum(definition)
  };
}
