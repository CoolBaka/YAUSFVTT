export const SYSTEM_ID = "yaus";
export const SYSTEM_TITLE = "Yet Another Universal System";

export const ACTOR_TYPES = Object.freeze(["character", "npc", "unnamedNpc"]);
export const NPC_ACTOR_TYPES = Object.freeze(["npc", "unnamedNpc"]);
export const LINKED_ACTOR_TYPES = Object.freeze(["character", "npc"]);
export const OBSERVER_SHEET_TABS = Object.freeze([
  "main",
  "inventory",
  "resources",
  "biography"
]);

export function isYausActorType(type) {
  return ACTOR_TYPES.includes(type);
}

export function isNpcActorType(type) {
  return NPC_ACTOR_TYPES.includes(type);
}

export function actorTokensAreLinked(type) {
  return LINKED_ACTOR_TYPES.includes(type);
}
export const MAX_SKILL_LEVEL = 6;
export const PROFESSIONAL_CREATION_LIMIT = 2;
export const MAX_PARAMETER_VALUE = 6;
export const MAX_BORDER_WIDTH = 8;

export const ITEM_TYPES = Object.freeze(["weapon", "armor", "clothing", "misc"]);

export const RESOURCE_TYPES = Object.freeze(["natural", "ordinary"]);
export const RESOURCE_MAX_MODES = Object.freeze(["fixed", "parameter", "skill"]);

/** Distance bands shared by the battlefield and weapon range modifiers. */
export const RANGE_BANDS = Object.freeze([
  { id: "cqb", labelKey: "YAUS.Range.cqb" },
  { id: "close", labelKey: "YAUS.Range.close" },
  { id: "normal", labelKey: "YAUS.Range.normal" },
  { id: "far", labelKey: "YAUS.Range.far" }
]);

export const RANGE_BAND_IDS = Object.freeze(RANGE_BANDS.map(band => band.id));

/** Battlefield fields in display order. Not in Battle is always first. */
export const BATTLEFIELD_FIELDS = Object.freeze([
  { id: "notInBattle", labelKey: "YAUS.Battle.NotInBattle", slots: 8 },
  ...RANGE_BANDS.map(band => ({ ...band, slots: 2 }))
]);

export const BATTLEFIELD_DISTANCE_FIELDS = Object.freeze(
  RANGE_BANDS.map(band => band.id)
);

export const BATTLEFIELD_FLAG = "battlefield";

export const WEAPON_TYPES = Object.freeze([
  "meleeAgi",
  "meleeStr",
  "rangedAgi",
  "rangedStr",
  "special"
]);

export const CRIT_MODES = Object.freeze(["effect", "doubleDamage", "addDamage"]);

export const ITEM_ICON_OPTIONS = Object.freeze({
  weapon: Object.freeze([
    { id: "sword", class: "fa-solid fa-sword", labelKey: "YAUS.ItemIcons.sword" },
    { id: "gun", class: "fa-solid fa-gun", labelKey: "YAUS.ItemIcons.gun" }
  ]),
  armor: Object.freeze([
    { id: "shield", class: "fa-solid fa-shield-halved", labelKey: "YAUS.ItemIcons.shield" },
    { id: "helmet", class: "fa-solid fa-helmet-safety", labelKey: "YAUS.ItemIcons.helmet" }
  ]),
  clothing: Object.freeze([
    { id: "shirt", class: "fa-solid fa-shirt", labelKey: "YAUS.ItemIcons.shirt" },
    { id: "panties", class: "fa-solid fa-panties", labelKey: "YAUS.ItemIcons.panties" }
  ]),
  misc: Object.freeze([
    { id: "box", class: "fa-solid fa-box", labelKey: "YAUS.ItemIcons.box" },
    { id: "gem", class: "fa-solid fa-gem", labelKey: "YAUS.ItemIcons.gem" },
    { id: "key", class: "fa-solid fa-key", labelKey: "YAUS.ItemIcons.key" },
    { id: "flask", class: "fa-solid fa-flask", labelKey: "YAUS.ItemIcons.flask" }
  ])
});

export const DEFAULT_ITEM_TYPE_ICONS = Object.freeze({
  weapon: "fa-solid fa-sword",
  armor: "fa-solid fa-shield-halved",
  clothing: "fa-solid fa-shirt",
  misc: "fa-solid fa-box"
});

export function isValidItemIcon(type, iconClass) {
  return ITEM_ICON_OPTIONS[type]?.some(option => option.class === iconClass) ?? false;
}

/**
 * Safe font choices. A stored theme may only reference these keys; arbitrary
 * CSS and font URLs are never accepted.
 */
export const FONT_OPTIONS = Object.freeze([
  { id: "default", family: "Signika, sans-serif" },
  { id: "serif", family: "Georgia, 'Times New Roman', serif" },
  { id: "sans", family: "'Segoe UI', Arial, sans-serif" },
  { id: "mono", family: "'Cascadia Mono', Consolas, monospace" },
  { id: "fantasy", family: "'Palatino Linotype', 'Book Antiqua', serif" }
]);

export const DEFAULT_FONT = "default";

export function fontFamilyFor(fontId) {
  return FONT_OPTIONS.find(option => option.id === fontId)?.family ?? FONT_OPTIONS[0].family;
}

export function isValidFont(fontId) {
  return FONT_OPTIONS.some(option => option.id === fontId);
}
