import { YausRuleError } from "./errors.mjs";
import {
  BASE_PARAMETER_MAX,
  baseParameterCount,
  parameterKind,
  parameterMaximum,
  parameterMinimum
} from "./parameters.mjs";

export const NPC_PRESETS = Object.freeze(["weak", "normal", "strong"]);

/** @returns {number} Offset for a preset, falling back to the normal offset. */
export function npcPoolOffset(offsets, preset) {
  const value = Number(offsets?.[preset]);
  return Number.isInteger(value) && value >= 0 ? value : Number(offsets?.normal) || 12;
}

/** @returns {number} Base count plus the selected preset's configured offset. */
export function npcPoolTotal(definitions, preset, offsets) {
  return baseParameterCount(definitions) + npcPoolOffset(offsets, preset);
}

/**
 * Generate an exact total across eligible parameters.
 *
 * Excluded additional parameters are not returned. The caller leaves their
 * existing values untouched.
 *
 * @param {object} input
 * @param {object[]} input.definitions
 * @param {"weak"|"normal"|"strong"} input.preset
 * @param {object} input.offsets
 * @param {number} [input.limit] World parameter limit for boss NPCs.
 * @param {boolean} [input.boss] Allow randomization up to the world parameter limit.
 * @param {() => number} [input.rng]
 * @returns {{pool: number, values: Record<string, number>, eligibleIds: string[]}}
 */
export function randomizeNpcParameters({
  definitions,
  preset,
  offsets,
  limit = BASE_PARAMETER_MAX,
  boss = false,
  rng = Math.random
}) {
  if (!Array.isArray(definitions)) throw new YausRuleError("invalidDefinitions");
  if (!NPC_PRESETS.includes(preset)) throw new YausRuleError("invalidPreset");
  if (typeof rng !== "function") throw new YausRuleError("invalidRng");

  const eligible = definitions.filter(definition => {
    return parameterKind(definition) === "base" || !definition.excludeFromNpc;
  });
  if (!eligible.length) throw new YausRuleError("noEligibleNpcParameters");

  const pool = npcPoolTotal(definitions, preset, offsets);
  const worldLimit = Number.isInteger(Number(limit)) ? Number(limit) : BASE_PARAMETER_MAX;
  const cap = boss
    ? worldLimit
    : Math.min(BASE_PARAMETER_MAX, worldLimit);
  const minima = eligible.map(definition => parameterMinimum(definition));
  const maxima = eligible.map(definition => parameterMaximum(definition, cap));
  const minimumTotal = minima.reduce((sum, value) => sum + value, 0);
  const maximumTotal = maxima.reduce((sum, value) => sum + value, 0);
  if (pool < minimumTotal || pool > maximumTotal) {
    throw new YausRuleError("invalidNpcPool", {
      pool,
      minimum: minimumTotal,
      maximum: maximumTotal
    });
  }

  const values = eligible.map((definition, index) => minima[index]);
  let remaining = pool - minimumTotal;

  while (remaining > 0) {
    const available = [];
    for (let index = 0; index < eligible.length; index += 1) {
      if (values[index] < maxima[index]) available.push(index);
    }
    if (!available.length) throw new YausRuleError("invalidNpcPool");
    const randomIndex = Math.min(available.length - 1, Math.floor(rng() * available.length));
    const selected = available[Math.max(0, randomIndex)];
    values[selected] += 1;
    remaining -= 1;
  }

  return {
    pool,
    values: Object.fromEntries(eligible.map((definition, index) => [definition.id, values[index]])),
    eligibleIds: eligible.map(definition => definition.id)
  };
}
