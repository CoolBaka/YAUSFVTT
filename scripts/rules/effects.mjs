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
  const perLevel = raw.perLevel === true
    || raw.perLevel === "true"
    || raw.perLevel === "on"
    || raw.perLevel === 1;
  return {
    category,
    target,
    value: Math.trunc(value),
    ...(perLevel ? { perLevel: true } : {})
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

  for (const skill of skills ?? []) add(skill?.effects, skill?.level ?? 0);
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
    add(skill?.effects, { id: skill?.id ?? "", name: skill?.name ?? "", kind: "skill", level: skill?.level ?? 0 });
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
