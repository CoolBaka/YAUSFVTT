export const BAR_BRAWL_ACTOR_TYPES = Object.freeze([
  { id: "character", type: "character", labelKey: "YAUS.BarBrawl.PlayerSection" },
  { id: "npc", type: "npc", labelKey: "YAUS.BarBrawl.NpcSection" }
]);

export const DEFAULT_DISPLAY_BARS = 50;

export const DEFAULT_BAR = Object.freeze({
  id: "bar1",
  order: 0,
  attribute: "custom",
  otherVisibility: 0,
  ownerVisibility: 50,
  gmVisibility: -1,
  hideCombat: false,
  hideNoCombat: false,
  hideEmpty: false,
  hideFull: false,
  hideHud: false,
  value: 10,
  max: 10,
  mincolor: "#000000",
  maxcolor: "#FFFFFF",
  position: "bottom-inner",
  indentLeft: 0,
  indentRight: 0,
  shareHeight: false,
  style: "user",
  opacity: 80,
  ignoreMin: false,
  ignoreMax: false,
  invert: false,
  invertDirection: false,
  label: "",
  subdivisions: 0,
  subdivisionsOwner: false,
  fgImage: "",
  bgImage: "",
  hideBg: false
});

const BAR_COLORS = Object.freeze({
  bar1: { mincolor: "#8b1a1a", maxcolor: "#4caf50" },
  bar2: { mincolor: "#1e3a8a", maxcolor: "#60a5fa" },
  bar3: { mincolor: "#6b21a8", maxcolor: "#d8b4fe" }
});

function integer(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.trunc(number) : fallback;
}

function boolean(value, fallback = false) {
  if (value === undefined || value === null) return fallback;
  if (typeof value === "string") return value === "true" || value === "1" || value === "on";
  return Boolean(value);
}

function color(value, fallback) {
  return /^#[0-9a-f]{6}$/i.test(String(value ?? "")) ? value : fallback;
}

function attributePath(value) {
  return String(value ?? DEFAULT_BAR.attribute).replace(/^system\./, "");
}

/** Build a complete Bar Brawl bar object with safe defaults. */
export function defaultBar(id = "bar1", attribute = "custom", overrides = {}) {
  const colors = BAR_COLORS[id] ?? {};
  const bar = {
    ...DEFAULT_BAR,
    ...colors,
    ...overrides,
    id,
    attribute: attributePath(attribute)
  };
  if (bar.attribute === "custom") {
    bar.value = integer(overrides.value, 10);
    bar.max = integer(overrides.max, 10);
  }
  return normalizeBar(bar, id, integer(overrides.order, 0));
}

/** Normalize one bar from saved data or form data. */
export function normalizeBar(raw = {}, fallbackId = "bar1", fallbackOrder = 0) {
  const id = String(raw.id || fallbackId || "bar1");
  const source = raw && typeof raw === "object" ? raw : {};
  return {
    ...DEFAULT_BAR,
    ...source,
    id,
    order: integer(source.order, fallbackOrder),
    attribute: attributePath(source.attribute),
    otherVisibility: integer(source.otherVisibility, DEFAULT_BAR.otherVisibility),
    ownerVisibility: integer(source.ownerVisibility, DEFAULT_BAR.ownerVisibility),
    gmVisibility: integer(source.gmVisibility, DEFAULT_BAR.gmVisibility),
    hideCombat: boolean(source.hideCombat),
    hideNoCombat: boolean(source.hideNoCombat),
    hideEmpty: boolean(source.hideEmpty),
    hideFull: boolean(source.hideFull),
    hideHud: boolean(source.hideHud),
    value: integer(source.value, DEFAULT_BAR.value),
    max: integer(source.max, DEFAULT_BAR.max),
    mincolor: color(source.mincolor, DEFAULT_BAR.mincolor),
    maxcolor: color(source.maxcolor, DEFAULT_BAR.maxcolor),
    position: String(source.position ?? DEFAULT_BAR.position),
    indentLeft: integer(source.indentLeft, DEFAULT_BAR.indentLeft),
    indentRight: integer(source.indentRight, DEFAULT_BAR.indentRight),
    shareHeight: boolean(source.shareHeight),
    style: String(source.style ?? DEFAULT_BAR.style),
    opacity: Math.max(0, Math.min(100, integer(source.opacity, DEFAULT_BAR.opacity))),
    ignoreMin: boolean(source.ignoreMin),
    ignoreMax: boolean(source.ignoreMax),
    invert: boolean(source.invert),
    invertDirection: boolean(source.invertDirection),
    label: String(source.label ?? ""),
    subdivisions: Math.max(0, Math.min(20, integer(source.subdivisions, 0))),
    subdivisionsOwner: boolean(source.subdivisionsOwner),
    fgImage: String(source.fgImage ?? ""),
    bgImage: String(source.bgImage ?? ""),
    hideBg: boolean(source.hideBg)
  };
}

/** Normalize a Bar Brawl `resourceBars` map and return an ordered array. */
export function normalizeBarMap(raw = {}) {
  const entries = raw && typeof raw === "object" && !Array.isArray(raw)
    ? Object.entries(raw)
    : Array.isArray(raw)
      ? raw.map((bar, index) => [bar?.id || `bar${index + 1}`, bar])
      : [];
  return entries
    .filter(([id, bar]) => id && bar && typeof bar === "object")
    .map(([id, bar], index) => normalizeBar({ ...bar, id }, id, index))
    .sort((left, right) => left.order - right.order || left.id.localeCompare(right.id))
    .map((bar, index) => ({ ...bar, order: index }));
}

/** Convert an ordered bar array back into the Bar Brawl map format. */
export function barMapFromArray(bars = []) {
  return Object.fromEntries(
    Array.from(bars ?? []).map((bar, index) => {
      const normalized = normalizeBar(bar, bar?.id || `bar${index + 1}`, index);
      return [normalized.id, normalized];
    })
  );
}

/** Default bars offered when a type has no saved preset yet. */
export function starterBars() {
  return [
    defaultBar("bar1", "resources.health", { order: 0, position: "bottom-inner" }),
    defaultBar("bar2", "resources.stress", { order: 1, position: "top-inner" }),
    defaultBar("bar3", "resources.fate", { order: 2, position: "top-inner" })
  ];
}

/** Normalize a saved Bar Brawl Integration preset for one actor type. */
export function normalizePreset(raw = null, fallbackBars = starterBars()) {
  const hasSource = Boolean(raw && typeof raw === "object");
  const source = hasSource ? raw : {};
  const hasBars = source.bars !== undefined || source.resourceBars !== undefined;
  const bars = normalizeBarMap(source.bars ?? source.resourceBars ?? {});
  return {
    displayBars: integer(source.displayBars, DEFAULT_DISPLAY_BARS),
    nativeBar1: String(source.nativeBar1 ?? ""),
    nativeBar2: String(source.nativeBar2 ?? ""),
    bars: barMapFromArray(hasSource && hasBars ? bars : fallbackBars)
  };
}

/** Next free bar id in the same style as Bar Brawl. */
export function nextBarId(bars = []) {
  const existing = new Set(Array.from(bars ?? []).map(bar => bar.id));
  for (let index = 1; index < 10; index += 1) {
    const id = `bar${index}`;
    if (!existing.has(id)) return id;
  }
  return `bar${Math.random().toString(36).slice(2, 8)}`;
}
