/**
 * Pure condition helpers for injury, stress, and Fate penalties.
 */

export function injuryThresholdFor(healthMax, mode = "half", staticValue = 0) {
  const max = Math.max(0, Number(healthMax) || 0);
  if (mode === "quarter") return Math.floor(max / 4) + 1;
  if (mode === "static") return Math.max(0, Math.trunc(Number(staticValue) || 0));
  return Math.floor(max / 2) + 1;
}

export function stressThresholdFor(stressMax, mode = "half") {
  const max = Math.max(0, Number(stressMax) || 0);
  const ratio = mode === "threeQuarters" ? 3 / 4 : 1 / 2;
  return Math.floor(max * ratio);
}

/**
 * @returns {{level: "none"|"yellow"|"red", threshold: number, penalty: number}}
 */
export function stressWarningFor(stressValue, stressMax, threshold, penalty) {
  const value = Math.max(0, Number(stressValue) || 0);
  const max = Math.max(0, Number(stressMax) || 0);
  const limit = Math.max(0, Math.trunc(Number(threshold) || 0));
  const rollPenalty = Math.max(0, Math.trunc(Number(penalty) || 0));
  if (max > 0 && value > max) {
    return { level: "red", threshold: limit, penalty: rollPenalty };
  }
  if (value > limit) {
    return { level: "yellow", threshold: limit, penalty: rollPenalty };
  }
  return { level: "none", threshold: limit, penalty: rollPenalty };
}

/**
 * Fate penalty applied to rolls. Only the first three Fate points matter, so
 * extra Fate above a maximum of 3 never increases the penalty.
 *
 * @returns {number} A non-positive integer modifier.
 */
export function fatePenaltyFor(fateValue, fateMax, mode = "progressive") {
  const value = Math.max(0, Number(fateValue) || 0);
  const max = Math.max(0, Number(fateMax) || 0);
  if (value >= 3) return 0;
  if (mode === "always") return -1;
  const relevantMax = Math.min(3, max);
  return -Math.max(0, relevantMax - value);
}
