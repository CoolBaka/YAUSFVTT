import { FONT_OPTIONS, MAX_BORDER_WIDTH, fontFamilyFor, isValidFont } from "../config.mjs";
import {
  getActionOverlayTheme,
  getChatTheme,
  getColorThemePreset,
  getDefaultTheme,
  getDialogTheme,
  getInterfaceStyle
} from "../settings.mjs";
import { COLOR_THEME_PRESET_IDS } from "./color-presets.mjs";

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export function safeColor(value, fallback) {
  return typeof value === "string" && HEX_COLOR.test(value) ? value : fallback;
}

export function hexToRgba(value, opacity = 100) {
  const color = safeColor(value, "#000000");
  const alpha = Math.min(100, Math.max(0, Number(opacity) || 0)) / 100;
  const red = Number.parseInt(color.slice(1, 3), 16);
  const green = Number.parseInt(color.slice(3, 5), 16);
  const blue = Number.parseInt(color.slice(5, 7), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function safeBorderWidth(value, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(MAX_BORDER_WIDTH, Math.max(0, Math.trunc(number)));
}

function safeOpacity(value, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(100, Math.max(0, Math.trunc(number)));
}

function safePreset(value, fallback) {
  return COLOR_THEME_PRESET_IDS.includes(value) ? value : fallback;
}

// Use a separate flag so switching styles never rewrites an actor's Classic theme.
export function actorThemePath() {
  return getInterfaceStyle() === "caseFile" ? "flags.yaus.caseFileTheme" : "system.theme";
}

export function actorAppearance(actor) {
  return effectiveTheme(foundry.utils.getProperty(actor, actorThemePath()));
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
    preset: customized
      ? safePreset(actorTheme?.preset, "custom")
      : safePreset(getColorThemePreset(), "transparentDark"),
    font,
    fontFamily: fontFamilyFor(font),
    textColor: customized
      ? safeColor(actorTheme?.textColor, defaults.textColor)
      : safeColor(defaults.textColor, "#191813"),
    backgroundColor: customized
      ? safeColor(actorTheme?.backgroundColor, defaults.backgroundColor)
      : safeColor(defaults.backgroundColor, "#f5efe0"),
    backgroundOpacity: customized
      ? safeOpacity(actorTheme?.backgroundOpacity, defaults.backgroundOpacity)
      : safeOpacity(defaults.backgroundOpacity, 100),
    nameFieldBackground: customized
      ? safeColor(actorTheme?.nameFieldBackground, defaults.nameFieldBackground)
      : safeColor(defaults.nameFieldBackground, "#2a231b"),
    borderColor: customized
      ? safeColor(actorTheme?.borderColor, defaults.borderColor)
      : safeColor(defaults.borderColor, "#8b3434"),
    borderWidth: customized
      ? safeBorderWidth(actorTheme?.borderWidth, defaults.borderWidth)
      : safeBorderWidth(defaults.borderWidth, 1),
    borderOpacity: customized
      ? safeOpacity(actorTheme?.borderOpacity, defaults.borderOpacity)
      : safeOpacity(defaults.borderOpacity, 100),
    panelBorders: customized
      ? (actorTheme?.panelBorders === undefined ? defaults.panelBorders : Boolean(actorTheme.panelBorders))
      : Boolean(defaults.panelBorders),
    inventoryBackground: customized
      ? safeColor(actorTheme?.inventoryBackground, defaults.inventoryBackground)
      : safeColor(defaults.inventoryBackground, "#fffdf7"),
    inventoryHeaderBackground: customized
      ? safeColor(actorTheme?.inventoryHeaderBackground, defaults.inventoryHeaderBackground)
      : safeColor(defaults.inventoryHeaderBackground, "#f3ead9"),
    inventoryBorderColor: customized
      ? safeColor(actorTheme?.inventoryBorderColor, defaults.inventoryBorderColor)
      : safeColor(defaults.inventoryBorderColor, "#c9bda8"),
    positiveColor: customized
      ? safeColor(actorTheme?.positiveColor, defaults.positiveColor)
      : safeColor(defaults.positiveColor, "#2f6a45"),
    negativeColor: customized
      ? safeColor(actorTheme?.negativeColor, defaults.negativeColor)
      : safeColor(defaults.negativeColor, "#8f2727"),
    stressColor: customized
      ? safeColor(actorTheme?.stressColor, defaults.stressColor)
      : safeColor(defaults.stressColor, "#3f6fae"),
    featureIconColor: customized
      ? safeColor(actorTheme?.featureIconColor, defaults.featureIconColor)
      : safeColor(defaults.featureIconColor, "#e7c873"),
    featureIconOpacity: customized
      ? safeOpacity(actorTheme?.featureIconOpacity, defaults.featureIconOpacity)
      : safeOpacity(defaults.featureIconOpacity, 80)
  };
}

/** Theme data for a freshly customized actor. */
export function themeFromForm({
  preset,
  font,
  textColor,
  backgroundColor,
  backgroundOpacity,
  nameFieldBackground,
  borderColor,
  borderWidth,
  borderOpacity,
  panelBorders,
  inventoryBackground,
  inventoryHeaderBackground,
  inventoryBorderColor,
  positiveColor,
  negativeColor,
  stressColor,
  featureIconColor,
  featureIconOpacity
} = {}) {
  const defaults = getDefaultTheme();
  return {
    customized: true,
    preset: safePreset(preset, "custom"),
    font: isValidFont(font) ? font : defaults.font,
    textColor: safeColor(textColor, defaults.textColor),
    backgroundColor: safeColor(backgroundColor, defaults.backgroundColor),
    backgroundOpacity: safeOpacity(backgroundOpacity, defaults.backgroundOpacity),
    nameFieldBackground: safeColor(nameFieldBackground, defaults.nameFieldBackground),
    borderColor: safeColor(borderColor, defaults.borderColor),
    borderWidth: safeBorderWidth(borderWidth, defaults.borderWidth),
    borderOpacity: safeOpacity(borderOpacity, defaults.borderOpacity),
    panelBorders: panelBorders === undefined ? defaults.panelBorders : Boolean(panelBorders),
    inventoryBackground: safeColor(inventoryBackground, defaults.inventoryBackground),
    inventoryHeaderBackground: safeColor(
      inventoryHeaderBackground,
      defaults.inventoryHeaderBackground
    ),
    inventoryBorderColor: safeColor(inventoryBorderColor, defaults.inventoryBorderColor),
    positiveColor: safeColor(positiveColor, defaults.positiveColor),
    negativeColor: safeColor(negativeColor, defaults.negativeColor),
    stressColor: safeColor(stressColor, defaults.stressColor),
    featureIconColor: safeColor(featureIconColor, defaults.featureIconColor),
    featureIconOpacity: safeOpacity(featureIconOpacity, defaults.featureIconOpacity)
  };
}

export function fontOptionsContext(selected) {
  return FONT_OPTIONS.map(option => ({
    ...option,
    selected: option.id === selected,
    label: game.i18n.localize(`YAUS.Theme.Fonts.${option.id}`)
  }));
}

function readableTextColor(background) {
  const color = safeColor(background, "#f5efe0");
  const red = Number.parseInt(color.slice(1, 3), 16);
  const green = Number.parseInt(color.slice(3, 5), 16);
  const blue = Number.parseInt(color.slice(5, 7), 16);
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
  return luminance > 0.58 ? "#191813" : "#f5efe0";
}

/** Publish the global action-overlay, chat, and dialog colors as CSS variables. */
export function applyGlobalAppearance() {
  if (typeof document === "undefined") return;
  const theme = getDefaultTheme();
  const overlay = getActionOverlayTheme();
  const chat = getChatTheme();
  const dialog = getDialogTheme();
  const root = document.documentElement;
  root.classList.toggle("yaus-case-file", getInterfaceStyle() === "caseFile");
  root.style.setProperty("--yaus-action-text", readableTextColor(overlay.background));
  root.style.setProperty("--yaus-action-button-text", readableTextColor(overlay.buttonColor));
  root.style.setProperty("--yaus-dialog-field-text", readableTextColor(dialog.fieldBackground));
  root.style.setProperty("--yaus-theme-text", theme.textColor);
  root.style.setProperty(
    "--yaus-action-bg",
    hexToRgba(overlay.background, overlay.backgroundOpacity)
  );
  root.style.setProperty(
    "--yaus-action-field-bg",
    hexToRgba(overlay.fieldBackground, overlay.fieldOpacity)
  );
  root.style.setProperty("--yaus-action-bar-color", overlay.barColor);
  root.style.setProperty("--yaus-action-hp-bar-color", overlay.hpBarColor);
  root.style.setProperty("--yaus-action-stress-bar-color", overlay.stressBarColor);
  root.style.setProperty("--yaus-action-fate-bar-color", overlay.fateBarColor);
  root.style.setProperty("--yaus-action-custom-bar-color", overlay.customBarColor);
  root.style.setProperty("--yaus-action-positive-button-color", overlay.positiveButtonColor);
  root.style.setProperty("--yaus-action-negative-button-color", overlay.negativeButtonColor);
  root.style.setProperty("--yaus-action-icon-color", overlay.iconColor);
  root.style.setProperty("--yaus-action-icon-text", overlay.iconTextColor);
  root.style.setProperty("--yaus-action-button-color", overlay.buttonColor);
  root.style.setProperty("--yaus-feature-icon-color", theme.featureIconColor);
  root.style.setProperty("--yaus-feature-icon-opacity", String(theme.featureIconOpacity / 100));
  root.style.setProperty("--yaus-chat-font", fontFamilyFor(chat.font));
  root.style.setProperty(
    "--yaus-chat-bg",
    hexToRgba(chat.background, chat.backgroundOpacity)
  );
  root.style.setProperty(
    "--yaus-chat-wrapper-bg",
    hexToRgba(chat.wrapperBackground, chat.wrapperBackgroundOpacity)
  );
  root.style.setProperty("--yaus-chat-border", chat.borderColor);
  root.style.setProperty("--yaus-chat-text", chat.textColor);
  root.style.setProperty("--yaus-chat-muted", chat.mutedTextColor);
  root.style.setProperty("--yaus-chat-header-text", chat.headerTextColor);
  root.style.setProperty("--yaus-chat-accent", chat.accentTextColor);
  root.style.setProperty("--yaus-chat-positive", chat.positiveTextColor);
  root.style.setProperty("--yaus-chat-negative", chat.negativeTextColor);
  root.style.setProperty(
    "--yaus-dialog-bg",
    hexToRgba(dialog.background, dialog.backgroundOpacity)
  );
  root.style.setProperty(
    "--yaus-dialog-field-bg",
    hexToRgba(dialog.fieldBackground, dialog.fieldOpacity)
  );
  root.style.setProperty("--yaus-dialog-text", readableTextColor(dialog.background));
  root.style.setProperty("--yaus-dialog-positive", theme.positiveColor);
  root.style.setProperty("--yaus-dialog-negative", theme.negativeColor);
  root.style.setProperty("--yaus-roll-button-text", dialog.rollButtonText);
}
