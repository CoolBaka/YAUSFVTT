import { MAX_SKILL_LEVEL } from "../config.mjs";

/** Categories used by mechanical changes on skills, features, and items. */
export const EFFECT_CATEGORIES = Object.freeze([
  "parameter",
  "stat",
  "variable",
  "skill",
  "onHit",
  "onBeingHit"
]);

export const EFFECT_ATTACK_TYPES = Object.freeze(["any", "melee", "ranged"]);

export const EFFECT_SKILL_MODES = Object.freeze(["limitMax", "changeLevel"]);

export const EFFECT_EVENT_TARGETS = Object.freeze([
  { id: "ownStress", labelKey: "YAUS.EffectTarget.ownStress" },
  { id: "ownHp", labelKey: "YAUS.EffectTarget.ownHp" },
  { id: "damage", labelKey: "YAUS.EffectTarget.damage" },
  { id: "targetStress", labelKey: "YAUS.EffectTarget.targetStress" },
  { id: "targetHp", labelKey: "YAUS.EffectTarget.targetHp" }
]);

export const EFFECT_STAT_TARGETS = Object.freeze([
  { id: "healthMax", labelKey: "YAUS.EffectTarget.healthMax" },
  { id: "stressMax", labelKey: "YAUS.EffectTarget.stressMax" },
  { id: "defense", labelKey: "YAUS.EffectTarget.defense" },
  { id: "initiative", labelKey: "YAUS.EffectTarget.initiative" },
  { id: "rollResult", labelKey: "YAUS.EffectTarget.rollResult" }
]);

export const EFFECT_VARIABLE_TARGETS = Object.freeze([
  { id: "fateMax", labelKey: "YAUS.EffectTarget.fateMax" }
]);

export function effectCategoryFromTarget(target) {
  const prefix = String(target ?? "").split(".")[0];
  return EFFECT_CATEGORIES.includes(prefix) ? prefix : null;
}

/**
 * Normalize one mechanical change. Targets are stored as `category.id`
 * (for example `stat.healthMax` or `parameter.str`).
 *
 * @param {unknown} raw
 * @returns {{category: string, target: string, value: number}|null}
 */
export function normalizeEffect(raw) {
  if (!raw || typeof raw !== "object") return null;
  const value = Number(raw.value);
  const rawTarget = String(raw.target ?? "").trim();
  if (!rawTarget) return null;
  const targetCategory = effectCategoryFromTarget(rawTarget);
  const fallbackCategory = EFFECT_CATEGORIES.includes(raw.category) ? raw.category : null;
  const eventTarget = rawTarget.startsWith("event.");
  const category = targetCategory
    ?? (eventTarget
      ? (fallbackCategory === "onHit" || fallbackCategory === "onBeingHit" ? fallbackCategory : null)
      : fallbackCategory);
  if (!category) return null;
  const mode = EFFECT_SKILL_MODES.includes(raw.mode) ? raw.mode : "changeLevel";
  const allowZero = category === "skill" && mode === "limitMax";
  if (!Number.isFinite(value) || (Math.trunc(value) === 0 && !allowZero)) return null;
  const normalizedValue = category === "skill" && mode === "limitMax"
    ? Math.max(0, Math.trunc(value))
    : Math.trunc(value);

  const target = targetCategory || eventTarget ? rawTarget : `${category}.${rawTarget}`;
  const perLevel = raw.perLevel === true
    || raw.perLevel === "true"
    || raw.perLevel === "on"
    || raw.perLevel === 1;
  const applyPerLevel = perLevel && !(category === "skill" && mode === "limitMax");
  const attackType = EFFECT_ATTACK_TYPES.includes(raw.attackType)
    ? raw.attackType
    : "any";
  return {
    category,
    target,
    value: normalizedValue,
    ...(applyPerLevel ? { perLevel: true } : {}),
    ...(category === "onHit" || category === "onBeingHit" ? { attackType } : {}),
    ...(category === "skill" ? { mode } : {})
  };
}

/** @returns {{category: string, target: string, value: number}[]} */
export function normalizeEffects(source) {
  if (!Array.isArray(source)) return [];
  return source.map(normalizeEffect).filter(Boolean);
}

function storedSkillLevel(skill) {
  return Math.max(0, Math.trunc(Number(skill?.level) || 0));
}

/**
 * Sum every active mechanical change.
 *
 * Skill and feature changes are always active. Item changes and armor/clothing
 * Defense values only apply while the item is equipped.
 *
 * Per-level skill effects always use the stored skill level, never an effective
 * level calculated from skill effects, so level-changing effects cannot feed
 * back into their own multiplier.
 *
 * @param {{skills?: object[], features?: object[], equipment?: object[]}} [source]
 * @returns {{parameters: Record<string, number>, stats: Record<string, number>, variables: Record<string, number>}}
 */
export function collectEffectTotals({ skills = [], features = [], equipment = [] } = {}) {
  const totals = { parameters: {}, stats: {}, variables: {} };
  const buckets = { parameter: "parameters", stat: "stats", variable: "variables" };
  const add = (effects, level = 1) => {
    for (const effect of normalizeEffects(effects)) {
      const [category, ...parts] = effect.target.split(".");
      const id = parts.join(".");
      const bucket = buckets[category];
      if (!id || !bucket) continue;
      const multiplier = effect.perLevel ? Math.max(0, Math.trunc(Number(level) || 0)) : 1;
      const value = effect.value * multiplier;
      if (!value) continue;
      totals[bucket][id] = (totals[bucket][id] ?? 0) + value;
    }
  };

  for (const skill of skills ?? []) add(skill?.effects, storedSkillLevel(skill));
  for (const feature of features ?? []) add(feature?.effects);

  for (const item of equipment ?? []) {
    if (!item?.equipped) continue;
    add(item.effects);
    if (item.type === "armor") {
      const defense = Number(item.defense);
      if (Number.isFinite(defense) && defense !== 0) {
        totals.stats.defense = (totals.stats.defense ?? 0) + Math.trunc(defense);
      }
    }
  }

  return totals;
}

/**
 * Collect skill level changes and maximum limits from all active sources.
 * Skill limits use the lowest cap; level changes sum and apply per-level when
 * requested.
 */
export function collectSkillEffectTotals({ skills = [], features = [], equipment = [] } = {}) {
  const changes = {};
  const limits = {};
  const add = (effects, level = 1) => {
    for (const effect of normalizeEffects(effects)) {
      if (effect.category !== "skill") continue;
      const [, id] = effect.target.split(".");
      if (!id) continue;
      if (effect.mode === "limitMax") {
        const cap = Math.max(0, effect.value);
        limits[id] = limits[id] === undefined ? cap : Math.min(limits[id], cap);
        continue;
      }
      const multiplier = effect.perLevel ? Math.max(0, Math.trunc(Number(level) || 0)) : 1;
      changes[id] = (changes[id] ?? 0) + effect.value * multiplier;
    }
  };

  for (const skill of skills ?? []) add(skill?.effects, storedSkillLevel(skill));
  for (const feature of features ?? []) add(feature?.effects);
  for (const item of equipment ?? []) {
    if (item?.equipped) add(item.effects);
  }
  return { changes, limits };
}

/** Effective skill level after active skill-level effects. */
export function effectiveSkillLevel(skill, skillEffects) {
  const base = Math.max(0, Math.trunc(Number(skill?.level) || 0));
  return Math.max(0, base + Number(skillEffects?.changes?.[skill?.id] ?? 0));
}

/** Effective skill level after modifiers and effective per-skill limits. */
export function effectiveSkillLevelWithLimits(skill, skillEffects) {
  if (!skill) return 0;
  const level = effectiveSkillLevel(skill, skillEffects);
  const limit = skillEffects?.limits?.[skill.id];
  const max = Math.min(MAX_SKILL_LEVEL, limit ?? MAX_SKILL_LEVEL);
  return Math.max(0, Math.min(level, max));
}

/**
 * Collect on-hit and on-being-hit effects from active skill, feature, and
 * equipped-item sources.
 */
export function collectAttackEffects({ skills = [], features = [], equipment = [] } = {}) {
  const effects = [];
  const add = (sourceEffects, level = 1) => {
    for (const effect of normalizeEffects(sourceEffects)) {
      if (effect.category !== "onHit" && effect.category !== "onBeingHit") continue;
      const [, target] = effect.target.split(".");
      if (!target) continue;
      const multiplier = effect.perLevel ? Math.max(0, Math.trunc(Number(level) || 0)) : 1;
      const value = effect.value * multiplier;
      if (!value) continue;
      effects.push({
        ...effect,
        target,
        value,
        attackType: effect.attackType ?? "any"
      });
    }
  };

  for (const skill of skills ?? []) add(skill?.effects, storedSkillLevel(skill));
  for (const feature of features ?? []) add(feature?.effects);
  for (const item of equipment ?? []) {
    if (item?.equipped) add(item.effects);
  }
  return effects;
}

/** Keep attack effects for one event category and matching attack type. */
export function filterAttackEffects(effects, category, attackType = "any") {
  return (effects ?? []).filter(effect => {
    return effect?.category === category
      && (effect.attackType === "any" || effect.attackType === attackType);
  });
}

/**
 * Resolve the damage and resource deltas for one hit. Attacker effects use the
 * `onHit` perspective and defender effects use the `onBeingHit` perspective;
 * callers are responsible for filtering by attack type.
 */
export function resolveHitEffectDeltas({
  attackerEffects = [],
  defenderEffects = [],
  damage = 0,
  halfDamage = false
} = {}) {
  const total = (effects, target) => {
    return (effects ?? [])
      .filter(effect => effect?.target === target)
      .reduce((sum, effect) => sum + (Number(effect.value) || 0), 0);
  };
  const damageModifier = total(attackerEffects, "damage")
    + total(defenderEffects, "damage");
  const fullDamage = Math.max(0, Math.trunc(Number(damage) || 0) + damageModifier);
  const damageAmount = halfDamage ? Math.floor(fullDamage / 2) : fullDamage;
  return {
    ...(halfDamage ? { fullDamage } : {}),
    damage: damageAmount,
    targetHpDelta: -damageAmount
      + total(attackerEffects, "targetHp")
      + total(defenderEffects, "ownHp"),
    targetStressDelta: total(attackerEffects, "targetStress")
      + total(defenderEffects, "ownStress"),
    attackerHpDelta: total(attackerEffects, "ownHp")
      + total(defenderEffects, "targetHp"),
    attackerStressDelta: total(attackerEffects, "ownStress")
      + total(defenderEffects, "targetStress")
  };
}

/**
 * Collect per-target effect sources for tooltips and read-only modifier chips.
 * Skill effects marked per-level use their effective value at the skill level.
 *
 * @param {{skills?: object[], features?: object[], equipment?: object[]}} [source]
 * @returns {{parameters: Record<string, object[]>, stats: Record<string, object[]>, variables: Record<string, object[]>}}
 */
export function collectEffectSources({ skills = [], features = [], equipment = [] } = {}) {
  const sources = { parameters: {}, stats: {}, variables: {} };
  const buckets = { parameter: "parameters", stat: "stats", variable: "variables" };
  const add = (effects, { id, name, kind, level = 1 }) => {
    for (const effect of normalizeEffects(effects)) {
      const [category, ...parts] = effect.target.split(".");
      const idPart = parts.join(".");
      const bucket = buckets[category];
      if (!idPart || !bucket) continue;
      const multiplier = effect.perLevel ? Math.max(0, Math.trunc(Number(level) || 0)) : 1;
      const value = effect.value * multiplier;
      if (!value) continue;
      const entries = sources[bucket][idPart] ??= [];
      const existing = entries.find(entry => entry.id === id && entry.kind === kind);
      if (existing) {
        existing.value += value;
        existing.perLevel ||= Boolean(effect.perLevel);
      } else {
        entries.push({
          id,
          name,
          kind,
          value,
          perLevel: Boolean(effect.perLevel),
          level: effect.perLevel ? Math.max(0, Math.trunc(Number(level) || 0)) : null
        });
      }
    }
  };

  for (const skill of skills ?? []) {
    add(skill?.effects, {
      id: skill?.id ?? "",
      name: skill?.name ?? "",
      kind: "skill",
      level: storedSkillLevel(skill)
    });
  }
  for (const feature of features ?? []) {
    add(feature?.effects, { id: feature?.id ?? "", name: feature?.name ?? "", kind: "feature" });
  }
  for (const item of equipment ?? []) {
    if (!item?.equipped) continue;
    add(item.effects, { id: item?.id ?? "", name: item?.name ?? "", kind: "item" });
    if (item.type === "armor") {
      const defense = Number(item.defense);
      if (Number.isFinite(defense) && defense !== 0) {
        const entries = sources.stats.defense ??= [];
        const existing = entries.find(entry => entry.id === item.id && entry.kind === "item");
        if (existing) existing.value += Math.trunc(defense);
        else entries.push({
          id: item.id,
          name: item.name ?? "",
          kind: "item",
          value: Math.trunc(defense),
          perLevel: false,
          level: null
        });
      }
    }
  }

  return sources;
}

/**
 * Combine mechanical stat totals with manual resource modifiers.
 * Keys use the derived-data names (`health`, `stress`, `defense`, `initiative`).
 */
export function combineStatModifiers({ stats = {}, manual = {} } = {}) {
  const source = key => Number(stats[key]) || 0;
  const manualValue = key => Number(manual[key]) || 0;
  return {
    health: source("healthMax") + manualValue("health"),
    stress: source("stressMax") + manualValue("stress"),
    defense: source("defense") + manualValue("defense"),
    initiative: source("initiative") + manualValue("initiative")
  };
}
