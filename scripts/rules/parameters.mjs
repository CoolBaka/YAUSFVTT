/** Stable base parameter IDs. Formula code must use these IDs, never labels. */
export const BASE_PARAMETER_IDS = Object.freeze(["str", "agi", "will", "mind"]);

/** Normal maximum for every parameter unless a GM gives an additional parameter a lower cap. */
export const BASE_PARAMETER_MAX = 6;

/** Default appearance root. Stored under the `defaultTheme` setting. */
export const DEFAULT_THEME = Object.freeze({
  font: "default",
  textColor: "#f5efe0",
  backgroundColor: "#191813",
  backgroundOpacity: 68,
  nameFieldBackground: "#2a231b",
  borderColor: "#8b3434",
  borderWidth: 1,
  borderOpacity: 100,
  panelBorders: true,
  inventoryBackground: "#201c17",
  inventoryHeaderBackground: "#2a251e",
  inventoryBorderColor: "#4a4238",
  positiveColor: "#79c08b",
  negativeColor: "#e07a7a",
  stressColor: "#7aa8e0",
  featureIconColor: "#e7c873",
  featureIconOpacity: 80
});

/** Global colors for the bottom character action overlay. */
export const DEFAULT_ACTION_OVERLAY_THEME = Object.freeze({
  background: "#0c0b09",
  backgroundOpacity: 68,
  fieldBackground: "#1e1a15",
  fieldOpacity: 85,
  barColor: "#8f2727",
  hpBarColor: "#8f2727",
  stressBarColor: "#3f6fae",
  fateBarColor: "#8a6a1f",
  customBarColor: "#4b7a54",
  positiveButtonColor: "#4b7a54",
  negativeButtonColor: "#8f2727",
  iconColor: "#e7c873",
  iconTextColor: "#f5efe0",
  buttonColor: "#5c2929"
});

/** Global colors for editable dialogs and menus. */
export const DEFAULT_DIALOG_THEME = Object.freeze({
  background: "#191813",
  backgroundOpacity: 72,
  fieldBackground: "#201c17",
  fieldOpacity: 88,
  rollButtonText: "#f5efe0"
});

/** Global colors and font for YAUS chat cards. */
export const DEFAULT_CHAT_THEME = Object.freeze({
  font: "default",
  background: "#191813",
  backgroundOpacity: 72,
  wrapperBackground: "#0c0b09",
  wrapperBackgroundOpacity: 72,
  borderColor: "#8b3434",
  textColor: "#f5efe0",
  mutedTextColor: "#c7b8a8",
  headerTextColor: "#f5efe0",
  accentTextColor: "#e7c873",
  positiveTextColor: "#79c08b",
  negativeTextColor: "#e07a7a"
});

/** Default NPC point offsets added to the number of base parameters. */
export const DEFAULT_NPC_POOL_OFFSETS = Object.freeze({
  weak: 9,
  normal: 12,
  strong: 15
});

/**
 * Ordered default definitions. Empty labels/abbreviations mean the sheet uses
 * localized English/Russian fallbacks.
 */
export const DEFAULT_PARAMETER_DEFINITIONS = Object.freeze([
  Object.freeze({
    id: "str",
    kind: "base",
    label: "",
    abbreviation: "",
    max: BASE_PARAMETER_MAX,
    excludeFromNpc: false
  }),
  Object.freeze({
    id: "agi",
    kind: "base",
    label: "",
    abbreviation: "",
    max: BASE_PARAMETER_MAX,
    excludeFromNpc: false
  }),
  Object.freeze({
    id: "will",
    kind: "base",
    label: "",
    abbreviation: "",
    max: BASE_PARAMETER_MAX,
    excludeFromNpc: false
  }),
  Object.freeze({
    id: "mind",
    kind: "base",
    label: "",
    abbreviation: "",
    max: BASE_PARAMETER_MAX,
    excludeFromNpc: false
  })
]);

/** @returns {object[]} Mutable deep copy of the default definitions. */
export function defaultParameterDefinitions() {
  return DEFAULT_PARAMETER_DEFINITIONS.map(definition => ({ ...definition }));
}

/**
 * Build a safe ordered definition list. The four base parameters are always
 * restored first; malformed or duplicate additional entries are discarded.
 *
 * @param {unknown} source
 * @returns {object[]}
 */
export function normalizeParameterDefinitions(source) {
  const stored = Array.isArray(source) ? source : [];
  const byId = new Map();
  for (const raw of stored) {
    if (!raw || typeof raw !== "object" || typeof raw.id !== "string" || !raw.id) continue;
    if (byId.has(raw.id)) continue;
    byId.set(raw.id, raw);
  }

  const base = DEFAULT_PARAMETER_DEFINITIONS.map(defaults => {
    const raw = byId.get(defaults.id);
    return {
      ...defaults,
      label: typeof raw?.label === "string" ? raw.label : "",
      abbreviation: typeof raw?.abbreviation === "string" ? raw.abbreviation : "",
      max: BASE_PARAMETER_MAX,
      excludeFromNpc: false
    };
  });

  const additional = [];
  for (const raw of stored) {
    if (!raw || raw.kind !== "additional") continue;
    if (typeof raw.id !== "string" || !raw.id || BASE_PARAMETER_IDS.includes(raw.id)) continue;
    if (additional.some(entry => entry.id === raw.id)) continue;
    const max = Number(raw.max);
    additional.push({
      id: raw.id,
      kind: "additional",
      label: typeof raw.label === "string" && raw.label.trim() ? raw.label.trim() : raw.id,
      abbreviation: typeof raw.abbreviation === "string" && raw.abbreviation.trim()
        ? raw.abbreviation.trim()
        : "",
      max: Number.isInteger(max) ? Math.min(99, Math.max(1, max)) : 6,
      excludeFromNpc: Boolean(raw.excludeFromNpc)
    });
  }

  return [...base, ...additional];
}

/**
 * Validate a proposed definition list before it is persisted.
 *
 * @param {unknown} source
 * @returns {string[]} Stable error codes.
 */
export function validateParameterDefinitions(source) {
  if (!Array.isArray(source)) return ["invalidDefinitions"];
  const errors = [];
  const seen = new Set();
  const bases = source.filter(entry => entry && entry.kind === "base");

  if (bases.length !== BASE_PARAMETER_IDS.length) errors.push("invalidBaseCount");
  for (const [index, id] of BASE_PARAMETER_IDS.entries()) {
    if (bases[index]?.id !== id) errors.push("invalidBaseOrder");
  }

  for (const definition of source) {
    if (!definition || typeof definition !== "object") {
      errors.push("invalidDefinition");
      continue;
    }
    if (typeof definition.id !== "string" || !definition.id.trim()) errors.push("invalidId");
    if (seen.has(definition.id)) errors.push("duplicateId");
    seen.add(definition.id);
    if (!["base", "additional"].includes(definition.kind)) errors.push("invalidKind");
    if (definition.kind === "additional") {
      if (!definition.label || typeof definition.label !== "string" || !definition.label.trim()) {
        errors.push("missingLabel");
      }
      if (!Number.isInteger(definition.max) || definition.max < 1 || definition.max > 99) {
        errors.push("invalidMax");
      }
    }
  }
  return [...new Set(errors)];
}

/** @returns {"base"|"additional"} */
export function parameterKind(definition) {
  return definition?.kind === "base" ? "base" : "additional";
}

/** Normal minimum: `1` for base parameters, `0` for additional parameters. */
export function parameterMinimum(definition) {
  return parameterKind(definition) === "base" ? 1 : 0;
}

/**
 * Normal maximum value for a definition.
 * @param {object} definition
 * @param {number} [limit] World parameter limit. Defaults to the legacy base cap.
 * @returns {number}
 */
export function parameterMaximum(definition, limit = BASE_PARAMETER_MAX) {
  const cap = Number.isInteger(limit) && limit >= 1 ? limit : BASE_PARAMETER_MAX;
  if (parameterKind(definition) === "base") return cap;
  const max = Number(definition?.max);
  return Number.isInteger(max) ? Math.min(max, cap) : cap;
}

/**
 * Read a parameter from a dynamic map with the correct fallback.
 *
 * @param {Record<string, unknown>} parameters
 * @param {object} definition
 * @returns {number}
 */
export function readParameterValue(parameters, definition) {
  const fallback = parameterMinimum(definition);
  const value = Number(parameters?.[definition?.id]);
  return Number.isFinite(value) ? Math.max(0, value) : fallback;
}

/** @returns {number} Number of base definitions, normally four. */
export function baseParameterCount(definitions) {
  return definitions.filter(definition => parameterKind(definition) === "base").length;
}

/**
 * Convert stored data into a map keyed by all currently defined parameters.
 * Missing base entries become 1; missing additional entries become 0.
 *
 * @param {Record<string, unknown>} parameters
 * @param {object[]} definitions
 * @returns {Record<string, number>}
 */
export function materializeParameterValues(parameters, definitions) {
  const values = {};
  for (const definition of definitions) {
    values[definition.id] = readParameterValue(parameters, definition);
  }
  return values;
}
