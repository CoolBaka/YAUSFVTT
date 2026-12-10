import { BATTLEFIELD_FIELDS, RANGE_BAND_IDS } from "../config.mjs";

/**
 * Convert the number of battlefield fields between two tokens into a range
 * band. Tokens in the same field are CQB; each additional field moves one
 * band outward, capped at Far.
 *
 * @param {number} gap
 * @returns {"cqb"|"close"|"normal"|"far"}
 */
export function distanceBandForGap(gap) {
  const distance = Math.max(0, Math.trunc(Number(gap) || 0));
  return RANGE_BAND_IDS[Math.min(distance, RANGE_BAND_IDS.length - 1)];
}

/**
 * Determine the attack distance between two battlefield fields.
 * Returns null when either field is not a distance field.
 *
 * @param {string} zoneA
 * @param {string} zoneB
 * @returns {"cqb"|"close"|"normal"|"far"|null}
 */
export function distanceBandBetweenZones(zoneA, zoneB) {
  const indexA = RANGE_BAND_IDS.indexOf(zoneA);
  const indexB = RANGE_BAND_IDS.indexOf(zoneB);
  if (indexA < 0 || indexB < 0) return null;
  return distanceBandForGap(Math.abs(indexA - indexB));
}

/** @param {string} zone */
export function isBattlefieldDistanceZone(zone) {
  return RANGE_BAND_IDS.includes(zone);
}

/**
 * Return the field immediately to the left or right of a battlefield field.
 *
 * @param {string} fieldId
 * @param {"left"|"right"} direction
 * @returns {string|null}
 */
export function adjacentBattlefieldField(fieldId, direction) {
  const index = BATTLEFIELD_FIELDS.findIndex(field => field.id === fieldId);
  if (index < 0) return null;
  const offset = direction === "left" ? -1 : direction === "right" ? 1 : 0;
  return BATTLEFIELD_FIELDS[index + offset]?.id ?? null;
}
