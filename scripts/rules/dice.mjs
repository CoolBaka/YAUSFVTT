import { YausRuleError } from "./errors.mjs";

/** Raw d6 face to mapped value. */
export const DIE_FACE_MAP = Object.freeze({
  1: 0,
  2: 2,
  3: 3,
  4: 4,
  5: 5,
  6: 8
});

export const OUTCOMES = Object.freeze({
  CRITICAL_SUCCESS: "criticalSuccess",
  SUCCESS: "success",
  FAILURE: "failure",
  CRITICAL_FAILURE: "criticalFailure",
  NO_DIFFICULTY: "noDifficulty"
});

/**
 * @param {number} face Raw d6 face.
 * @returns {number}
 */
export function mapDieFace(face) {
  if (!Number.isInteger(face) || !(face in DIE_FACE_MAP)) {
    throw new YausRuleError("invalidDieFace", { face });
  }
  return DIE_FACE_MAP[face];
}

/**
 * Resolve a YAUS 2d6 check from raw faces. This is deliberately independent of
 * Foundry so criticals can only be based on raw dice.
 *
 * @param {object} input
 * @param {number[]} input.rawDice Exactly two raw d6 faces.
 * @param {number} [input.parameterValue]
 * @param {number} [input.skillLevel]
 * @param {number} [input.modifier]
 * @param {number} [input.rangeModifier]
 * @param {number|null} [input.difficulty]
 * @returns {{
 *   rawDice: number[],
 *   mappedDice: number[],
 *   diceTotal: number,
 *   parameterValue: number,
 *   skillLevel: number,
 *   modifier: number,
 *   rangeModifier: number,
 *   total: number,
 *   difficulty: number|null,
 *   criticalSuccess: boolean,
 *   criticalFailure: boolean,
 *   outcome: string
 * }}
 */
export function resolveRoll({
  rawDice,
  parameterValue = 0,
  skillLevel = 0,
  modifier = 0,
  rangeModifier = 0,
  difficulty = null
}) {
  if (!Array.isArray(rawDice) || rawDice.length !== 2) {
    throw new YausRuleError("invalidDiceCount");
  }
  rawDice.forEach(mapDieFace);

  const param = Number(parameterValue);
  const skill = Number(skillLevel);
  const mod = Number(modifier);
  const rangeMod = Number(rangeModifier);
  if (
    !Number.isFinite(param)
    || !Number.isFinite(skill)
    || !Number.isFinite(mod)
    || !Number.isFinite(rangeMod)
  ) {
    throw new YausRuleError("invalidRollValue");
  }
  if (!Number.isInteger(mod)) throw new YausRuleError("invalidModifier");
  if (!Number.isInteger(rangeMod)) throw new YausRuleError("invalidRangeModifier");
  if (difficulty !== null && difficulty !== undefined && difficulty !== "") {
    difficulty = Number(difficulty);
    if (!Number.isInteger(difficulty) || difficulty < 0) {
      throw new YausRuleError("invalidDifficulty");
    }
  } else {
    difficulty = null;
  }

  const mappedDice = rawDice.map(mapDieFace);
  const diceTotal = mappedDice[0] + mappedDice[1];
  const total = diceTotal + param + skill + mod + rangeMod;
  const criticalSuccess = rawDice.every(face => face === 6);
  const criticalFailure = rawDice.every(face => face === 1);

  let outcome;
  if (criticalSuccess) outcome = OUTCOMES.CRITICAL_SUCCESS;
  else if (criticalFailure) outcome = OUTCOMES.CRITICAL_FAILURE;
  else if (difficulty === null) outcome = OUTCOMES.NO_DIFFICULTY;
  else outcome = total >= difficulty ? OUTCOMES.SUCCESS : OUTCOMES.FAILURE;

  return {
    rawDice: [...rawDice],
    mappedDice,
    diceTotal,
    parameterValue: param,
    skillLevel: skill,
    modifier: mod,
    rangeModifier: rangeMod,
    total,
    difficulty,
    criticalSuccess,
    criticalFailure,
    outcome
  };
}

/**
 * Determine whether an attack hits a target. Critical success and critical
 * failure always override the numeric total.
 *
 * @param {number} total Attack total.
 * @param {number} defense Target Defense.
 * @param {{criticalSuccess?: boolean, criticalFailure?: boolean}} [critical]
 * @returns {boolean}
 */
export function attackHitsTarget(total, defense, {
  criticalSuccess = false,
  criticalFailure = false
} = {}) {
  if (criticalFailure) return false;
  if (criticalSuccess) return true;
  const attackTotal = Number(total);
  const targetDefense = Number(defense);
  return Number.isFinite(attackTotal)
    && Number.isFinite(targetDefense)
    && attackTotal >= targetDefense;
}

/** Standard difficulty presets from the rules source. */
export const DIFFICULTY_PRESETS = Object.freeze([
  { id: "easy", value: 9 },
  { id: "medium", value: 14 },
  { id: "hard", value: 18 },
  { id: "veryHard", value: 21 },
  { id: "impossible", value: 23 }
]);

/** Default target numbers keyed by preset ID. */
export const DEFAULT_DIFFICULTY_VALUES = Object.freeze(
  Object.fromEntries(DIFFICULTY_PRESETS.map(preset => [preset.id, preset.value]))
);
