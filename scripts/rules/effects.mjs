/** Categories used by mechanical changes on skills, features, and items. */
export const EFFECT_CATEGORIES = Object.freeze(["parameter", "stat", "variable"]);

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
  if (!Number.isFinite(value) || Math.trunc(value) === 0) return null;

  const rawTarget = String(raw.target ?? "").trim();
  if (!rawTarget) return null;
  const targetCategory = effectCategoryFromTarget(rawTarget);
  const fallbackCategory = EFFECT_CATEGORIES.includes(raw.category) ? raw.category : null;
  const category = targetCategory ?? fallbackCategory;
  if (!category) return null;

  const target = targetCategory ? rawTarget : `${category}.${rawTarget}`;
  return {
    category,
    target,
    value: Math.trunc(value)
  };
}

/** @returns {{category: string, target: string, value: number}[]} */
export function normalizeEffects(source) {
  if (!Array.isArray(source)) return [];
  return source.map(normalizeEffect).filter(Boolean);
}

/**
 * Sum every active mechanical change.
 *
 * Skill and feature changes are always active. Item changes and armor/clothing
 * Defense values only apply while the item is equipped.
 *
 * @param {{skills?: object[], features?: object[], equipment?: object[]}} [source]
 * @returns {{parameters: Record<string, number>, stats: Record<string, number>, variables: Record<string, number>}}
 */
export function collectEffectTotals({ skills = [], features = [], equipment = [] } = {}) {
  const totals = { parameters: {}, stats: {}, variables: {} };
  const buckets = { parameter: "parameters", stat: "stats", variable: "variables" };
  const add = effects => {
    for (const effect of normalizeEffects(effects)) {
      const [category, ...parts] = effect.target.split(".");
      const id = parts.join(".");
      const bucket = buckets[category];
      if (!id || !bucket) continue;
      totals[bucket][id] = (totals[bucket][id] ?? 0) + effect.value;
    }
  };

  for (const skill of skills ?? []) add(skill?.effects);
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
