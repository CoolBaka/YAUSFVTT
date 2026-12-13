import { CRIT_MODES } from "../config.mjs";
import {
  filterAttackEffects,
  normalizeEffects
} from "../rules/effects.mjs";

/** Normalize the optional critical-success configuration of a weapon/attack. */
export function normalizeCriticalConfig(raw = {}) {
  const enabled = Boolean(raw?.critEnabled ?? raw?.enabled);
  const mode = CRIT_MODES.includes(raw?.critMode)
    ? raw.critMode
    : CRIT_MODES.includes(raw?.mode)
      ? raw.mode
      : "doubleDamage";
  return {
    enabled,
    mode,
    effects: normalizeEffects(raw?.critEffects ?? raw?.effects),
    damage: String(raw?.critDamage ?? raw?.damage ?? "").trim()
  };
}

export function criticalDamageMultiplier(config, critical) {
  const normalized = normalizeCriticalConfig(config);
  return normalized.enabled && normalized.mode === "doubleDamage" && critical ? 2 : 1;
}

export function criticalExtraFormula(config, critical) {
  const normalized = normalizeCriticalConfig(config);
  return normalized.enabled && normalized.mode === "addDamage" && critical
    ? normalized.damage
    : "";
}

/** On-hit effects that apply only on a critical hit. */
export function criticalAttackEffects(config, critical, attackKind = "any") {
  const normalized = normalizeCriticalConfig(config);
  if (!normalized.enabled || normalized.mode !== "effect" || !critical) return [];
  return filterAttackEffects(normalized.effects, "onHit", attackKind)
    .map(effect => {
      const [, target] = String(effect.target ?? "").split(".");
      return target ? { ...effect, target } : null;
    })
    .filter(Boolean);
}
