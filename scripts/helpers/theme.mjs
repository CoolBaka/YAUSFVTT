import { FONT_OPTIONS, fontFamilyFor, isValidFont } from "../config.mjs";
import { getDefaultTheme } from "../settings.mjs";

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export function safeColor(value, fallback) {
  return typeof value === "string" && HEX_COLOR.test(value) ? value : fallback;
}

/**
 * Resolve the appearance used by one actor.
 * Uncustomized actors always follow the current global default.
 */
export function effectiveTheme(actorTheme) {
  const defaults = getDefaultTheme();
  const customized = Boolean(actorTheme?.customized);
  const font = customized && isValidFont(actorTheme?.font)
    ? actorTheme.font
    : defaults.font;
  return {
    customized,
    font,
    fontFamily: fontFamilyFor(font),
    textColor: customized
      ? safeColor(actorTheme?.textColor, defaults.textColor)
      : safeColor(defaults.textColor, "#191813"),
    backgroundColor: customized
      ? safeColor(actorTheme?.backgroundColor, defaults.backgroundColor)
      : safeColor(defaults.backgroundColor, "#f5efe0")
  };
}

/** Theme data for a freshly customized actor. */
export function themeFromForm(font, textColor, backgroundColor) {
  const defaults = getDefaultTheme();
  return {
    customized: true,
    font: isValidFont(font) ? font : defaults.font,
    textColor: safeColor(textColor, defaults.textColor),
    backgroundColor: safeColor(backgroundColor, defaults.backgroundColor)
  };
}

export function fontOptionsContext(selected) {
  return FONT_OPTIONS.map(option => ({
    ...option,
    selected: option.id === selected,
    label: game.i18n.localize(`YAUS.Theme.Fonts.${option.id}`)
  }));
}
