import {
  DEFAULT_ACTION_OVERLAY_THEME,
  DEFAULT_CHAT_THEME,
  DEFAULT_DIALOG_THEME,
  DEFAULT_THEME
} from "../rules/parameters.mjs";

export const COLOR_THEME_PRESET_IDS = Object.freeze([
  "transparentDark",
  "dark",
  "white",
  "transparentWhite",
  "cream",
  "fieldNotes",
  "custom"
]);

const charsheetBase = {
  font: "default",
  borderWidth: 1,
  borderOpacity: 100,
  panelBorders: true
};

/**
 * Complete global color sets. Transparent presets use background and field
 * opacity; the color inputs themselves remain six-digit hex values.
 */
export const COLOR_THEME_PRESETS = Object.freeze({
  transparentDark: {
    charsheet: { ...DEFAULT_THEME },
    overlay: { ...DEFAULT_ACTION_OVERLAY_THEME },
    dialog: { ...DEFAULT_DIALOG_THEME },
    chat: { ...DEFAULT_CHAT_THEME }
  },
  dark: {
    charsheet: {
      ...charsheetBase,
      textColor: "#f5efe0",
      backgroundColor: "#191813",
      backgroundOpacity: 100,
      nameFieldBackground: "#2a251e",
      borderColor: "#8b3434",
      inventoryBackground: "#201c17",
      inventoryHeaderBackground: "#2a251e",
      inventoryBorderColor: "#4a4238",
      positiveColor: "#79c08b",
      negativeColor: "#e07a7a",
      stressColor: "#7aa8e0",
      featureIconColor: "#e7c873",
      featureIconOpacity: 80
    },
    overlay: {
      background: "#0c0b09",
      backgroundOpacity: 90,
      fieldBackground: "#1e1a15",
      fieldOpacity: 100,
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
    },
    dialog: {
      background: "#191813",
      backgroundOpacity: 100,
      fieldBackground: "#201c17",
      fieldOpacity: 100,
      rollButtonText: "#f5efe0"
    },
    chat: {
      font: "default",
      background: "#191813",
      backgroundOpacity: 100,
      wrapperBackground: "#0c0b09",
      wrapperBackgroundOpacity: 100,
      borderColor: "#8b3434",
      textColor: "#f5efe0",
      mutedTextColor: "#c7b8a8",
      headerTextColor: "#f5efe0",
      accentTextColor: "#e7c873",
      positiveTextColor: "#79c08b",
      negativeTextColor: "#e07a7a"
    }
  },
  white: {
    charsheet: {
      ...charsheetBase,
      textColor: "#1c1a17",
      backgroundColor: "#ffffff",
      backgroundOpacity: 100,
      nameFieldBackground: "#f1eee8",
      borderColor: "#b8b0a2",
      inventoryBackground: "#ffffff",
      inventoryHeaderBackground: "#f1eee8",
      inventoryBorderColor: "#d7d0c4",
      positiveColor: "#2f6a45",
      negativeColor: "#8f2727",
      stressColor: "#3f6fae",
      featureIconColor: "#6b4e16",
      featureIconOpacity: 80
    },
    overlay: {
      background: "#ffffff",
      backgroundOpacity: 92,
      fieldBackground: "#f1eee8",
      fieldOpacity: 100,
      barColor: "#8f2727",
      hpBarColor: "#8f2727",
      stressBarColor: "#3f6fae",
      fateBarColor: "#8a6a1f",
      customBarColor: "#2f6a45",
      positiveButtonColor: "#2f6a45",
      negativeButtonColor: "#8f2727",
      iconColor: "#6b4e16",
      iconTextColor: "#1c1a17",
      buttonColor: "#e7ded0"
    },
    dialog: {
      background: "#ffffff",
      backgroundOpacity: 100,
      fieldBackground: "#f7f4ee",
      fieldOpacity: 100,
      rollButtonText: "#191813"
    },
    chat: {
      font: "default",
      background: "#ffffff",
      backgroundOpacity: 100,
      wrapperBackground: "#f1eee8",
      wrapperBackgroundOpacity: 100,
      borderColor: "#b8b0a2",
      textColor: "#1c1a17",
      mutedTextColor: "#6b6258",
      headerTextColor: "#1c1a17",
      accentTextColor: "#8b3434",
      positiveTextColor: "#2f6a45",
      negativeTextColor: "#8f2727"
    }
  },
  transparentWhite: {
    charsheet: {
      ...charsheetBase,
      textColor: "#1c1a17",
      backgroundColor: "#ffffff",
      backgroundOpacity: 68,
      nameFieldBackground: "#f1eee8",
      borderColor: "#b8b0a2",
      inventoryBackground: "#ffffff",
      inventoryHeaderBackground: "#f1eee8",
      inventoryBorderColor: "#d7d0c4",
      positiveColor: "#2f6a45",
      negativeColor: "#8f2727",
      stressColor: "#3f6fae",
      featureIconColor: "#6b4e16",
      featureIconOpacity: 80
    },
    overlay: {
      background: "#ffffff",
      backgroundOpacity: 68,
      fieldBackground: "#f1eee8",
      fieldOpacity: 88,
      barColor: "#8f2727",
      hpBarColor: "#8f2727",
      stressBarColor: "#3f6fae",
      fateBarColor: "#8a6a1f",
      customBarColor: "#2f6a45",
      positiveButtonColor: "#2f6a45",
      negativeButtonColor: "#8f2727",
      iconColor: "#6b4e16",
      iconTextColor: "#1c1a17",
      buttonColor: "#e7ded0"
    },
    dialog: {
      background: "#ffffff",
      backgroundOpacity: 72,
      fieldBackground: "#f7f4ee",
      fieldOpacity: 88,
      rollButtonText: "#191813"
    },
    chat: {
      font: "default",
      background: "#ffffff",
      backgroundOpacity: 80,
      wrapperBackground: "#f1eee8",
      wrapperBackgroundOpacity: 68,
      borderColor: "#b8b0a2",
      textColor: "#1c1a17",
      mutedTextColor: "#6b6258",
      headerTextColor: "#1c1a17",
      accentTextColor: "#8b3434",
      positiveTextColor: "#2f6a45",
      negativeTextColor: "#8f2727"
    }
  },
  cream: {
    charsheet: {
      ...charsheetBase,
      textColor: "#3b2f25",
      backgroundColor: "#f7ecd8",
      backgroundOpacity: 100,
      nameFieldBackground: "#efe2ca",
      borderColor: "#b38a5d",
      inventoryBackground: "#fff8ea",
      inventoryHeaderBackground: "#efe2ca",
      inventoryBorderColor: "#cdb896",
      positiveColor: "#4b7a54",
      negativeColor: "#9a3d3d",
      stressColor: "#5a7fa8",
      featureIconColor: "#8b5a3c",
      featureIconOpacity: 80
    },
    overlay: {
      background: "#2c241b",
      backgroundOpacity: 90,
      fieldBackground: "#3a3025",
      fieldOpacity: 100,
      barColor: "#a34a35",
      hpBarColor: "#a34a35",
      stressBarColor: "#5a7fa8",
      fateBarColor: "#b38a5d",
      customBarColor: "#4b7a54",
      positiveButtonColor: "#4b7a54",
      negativeButtonColor: "#9a3d3d",
      iconColor: "#e7c873",
      iconTextColor: "#fff6e6",
      buttonColor: "#8b5a3c"
    },
    dialog: {
      background: "#f7ecd8",
      backgroundOpacity: 100,
      fieldBackground: "#fff8ea",
      fieldOpacity: 100,
      rollButtonText: "#3b2f25"
    },
    chat: {
      font: "default",
      background: "#f7ecd8",
      backgroundOpacity: 100,
      wrapperBackground: "#efe2ca",
      wrapperBackgroundOpacity: 100,
      borderColor: "#b38a5d",
      textColor: "#3b2f25",
      mutedTextColor: "#7a6a58",
      headerTextColor: "#3b2f25",
      accentTextColor: "#8b5a3c",
      positiveTextColor: "#4b7a54",
      negativeTextColor: "#9a3d3d"
    }
  },
  fieldNotes: {
    charsheet: {
      ...DEFAULT_THEME,
      font: "sans",
      textColor: "#222f2d",
      backgroundColor: "#f8f3e5",
      backgroundOpacity: 100,
      nameFieldBackground: "#fffaf0",
      borderColor: "#235c50",
      borderOpacity: 40,
      inventoryBackground: "#fffaf0",
      inventoryHeaderBackground: "#e7dfc9",
      inventoryBorderColor: "#c5b898",
      positiveColor: "#235c50",
      negativeColor: "#9e4229",
      stressColor: "#335d79",
      featureIconColor: "#a56622",
      featureIconOpacity: 95
    },
    overlay: {
      ...DEFAULT_ACTION_OVERLAY_THEME,
      background: "#f8f3e5",
      backgroundOpacity: 100,
      fieldBackground: "#fffaf0",
      fieldOpacity: 100,
      barColor: "#235c50",
      hpBarColor: "#a1462b",
      stressBarColor: "#345f7c",
      fateBarColor: "#a56622",
      customBarColor: "#286859",
      positiveButtonColor: "#235c50",
      negativeButtonColor: "#9e4229",
      iconColor: "#235c50",
      iconTextColor: "#222f2d",
      buttonColor: "#235c50"
    },
    chat: {
      ...DEFAULT_CHAT_THEME,
      font: "sans",
      background: "#faf5e8",
      backgroundOpacity: 100,
      wrapperBackground: "#e8ddc3",
      wrapperBackgroundOpacity: 100,
      borderColor: "#baa67f",
      textColor: "#222f2d",
      mutedTextColor: "#655e50",
      headerTextColor: "#193e37",
      accentTextColor: "#814b1b",
      positiveTextColor: "#235c50",
      negativeTextColor: "#9e4229"
    },
    dialog: {
      background: "#f8f3e5",
      backgroundOpacity: 100,
      fieldBackground: "#fffaf0",
      fieldOpacity: 100,
      rollButtonText: "#fffaf0"
    }
  },
  custom: null
});

export function colorThemePresetOptions(selected) {
  return COLOR_THEME_PRESET_IDS.map(id => ({
    id,
    selected: id === selected,
    label: game.i18n.localize(`YAUS.Theme.Presets.${id}`)
  }));
}
