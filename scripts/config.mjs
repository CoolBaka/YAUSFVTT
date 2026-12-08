export const SYSTEM_ID = "yaus";
export const SYSTEM_TITLE = "Yet Another Universal System";

export const ACTOR_TYPES = Object.freeze(["character", "npc"]);
export const MAX_SKILL_LEVEL = 6;
export const PROFESSIONAL_CREATION_LIMIT = 2;
export const MAX_PARAMETER_VALUE = 6;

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
