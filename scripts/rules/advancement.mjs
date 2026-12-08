import { YausRuleError } from "./errors.mjs";

export const PHASES = Object.freeze({
  CREATION: "creation",
  ADVANCEMENT: "advancement"
});

export const CURRENCIES = Object.freeze({
  PARAMETER_POINTS: "parameterPoints",
  SKILL_POINTS: "skillPoints",
  EXPERIENCE: "experience"
});

/** @returns {"creation"|"advancement"} */
export function advancementPhase(creation) {
  return creation?.phase === PHASES.ADVANCEMENT ? PHASES.ADVANCEMENT : PHASES.CREATION;
}

export function isCreationPhase(creation) {
  return advancementPhase(creation) === PHASES.CREATION;
}

/** @param {unknown} multiplier */
export function validateMultiplier(multiplier) {
  const value = Number(multiplier);
  if (![1, 2, 3].includes(value)) throw new YausRuleError("invalidMultiplier");
  return value;
}

/** @returns {number} One-based target level, e.g. 5 when increasing 4 → 5. */
function validateTargetLevel(level) {
  if (!Number.isInteger(level) || level < 1) throw new YausRuleError("invalidLevel");
  return level;
}

function validateCurrentLevel(level) {
  if (!Number.isInteger(level) || level < 1) throw new YausRuleError("invalidLevel");
  return level;
}

/** @returns {1|2} Professional skills cost twice as much. */
export function skillCostFactor(professional) {
  return professional ? 2 : 1;
}

/**
 * Cost to increase a parameter from the previous level to `targetLevel`.
 * Creation parameters always cost one point per level.
 */
export function parameterStepCost(targetLevel, { phase, multiplier = 1 } = {}) {
  validateTargetLevel(targetLevel);
  if (phase === PHASES.ADVANCEMENT) {
    return 4 * targetLevel * validateMultiplier(multiplier);
  }
  return 1;
}

/**
 * Refund for decreasing a parameter from `currentLevel` to currentLevel − 1.
 */
export function parameterStepRefund(currentLevel, { phase, multiplier = 1 } = {}) {
  validateCurrentLevel(currentLevel);
  if (phase === PHASES.ADVANCEMENT) {
    return 4 * currentLevel * validateMultiplier(multiplier);
  }
  return 1;
}

/**
 * Refund for removing an entire additional parameter at `currentLevel`.
 */
export function parameterRemovalRefund(currentLevel, { phase, multiplier = 1 } = {}) {
  if (!Number.isInteger(currentLevel) || currentLevel < 0) throw new YausRuleError("invalidLevel");
  if (!currentLevel) return 0;
  if (phase === PHASES.ADVANCEMENT) {
    return 4 * validateMultiplier(multiplier) * ((currentLevel * (currentLevel + 1)) / 2);
  }
  return currentLevel;
}

/**
 * Cost to increase a skill from level − 1 to targetLevel.
 */
export function skillStepCost(targetLevel, { phase, professional = false, multiplier = 1 } = {}) {
  validateTargetLevel(targetLevel);
  const base = targetLevel * skillCostFactor(professional);
  return phase === PHASES.ADVANCEMENT ? base * validateMultiplier(multiplier) : base;
}

/**
 * Refund for decreasing a skill from currentLevel to currentLevel − 1.
 */
export function skillStepRefund(currentLevel, { phase, professional = false, multiplier = 1 } = {}) {
  validateCurrentLevel(currentLevel);
  const base = currentLevel * skillCostFactor(professional);
  return phase === PHASES.ADVANCEMENT ? base * validateMultiplier(multiplier) : base;
}

/**
 * Total cost paid to reach a skill level from zero in the current phase.
 */
export function skillTotalCost(level, { phase, professional = false, multiplier = 1 } = {}) {
  if (!Number.isInteger(level) || level < 0) throw new YausRuleError("invalidLevel");
  const base = skillCostFactor(professional) * ((level * (level + 1)) / 2);
  return phase === PHASES.ADVANCEMENT ? base * validateMultiplier(multiplier) : base;
}

/**
 * Refund for deleting an entire skill at `level`.
 */
export function skillRemovalRefund(level, { phase, professional = false, multiplier = 1 } = {}) {
  return skillTotalCost(level, { phase, professional, multiplier });
}

/**
 * Determine the pool and currency used for a phase.
 *
 * @param {"creation"|"advancement"} phase
 * @param {"parameter"|"skill"} type
 * @returns {{currency: string, path: string}}
 */
export function paymentTarget(phase, type) {
  if (phase === PHASES.CREATION) {
    return type === "parameter"
      ? { currency: CURRENCIES.PARAMETER_POINTS, path: "creation.parameterPoints" }
      : { currency: CURRENCIES.SKILL_POINTS, path: "creation.skillPoints" };
  }
  return { currency: CURRENCIES.EXPERIENCE, path: "experience" };
}
