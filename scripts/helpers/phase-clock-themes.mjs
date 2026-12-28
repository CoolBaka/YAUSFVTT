import { COLOR_THEME_PRESETS } from "./color-presets.mjs";

const YAUS_DARK = Object.freeze({
  background: "#191813",
  panel: "#242018",
  text: "#f5efe0",
  muted: "#c7b8a8",
  accent: "#c15b5b",
  border: "#8b3434",
  clockFace: "#191813",
  clockRim: "#0b0a08",
  innerFace: "#242018",
  pointer: "#c15b5b",
  moonShadow: "#11100e",
  clockText: "#f5efe0",
  clockMuted: "#c7b8a8",
  clockAccent: "#c15b5b",
  clockBorder: "#8b3434",
  clockPointerOutline: "#0a0a0a",
  clockEventBackground: "#242018",
  dayBorder: "#8b3434",
  calendarBackground: "#191813",
  calendarDayBackground: "#201c17",
  headerBackground: "#242018",
  headerText: "#f5efe0",
  weekdayColor: "#c7b8a8",
  eventColor: "#e07a7a",
  specialDayColor: "#e7c873",
  currentDayColor: "#c15b5b",
  phaseColors: ["#c15b5b", "#e7c873", "#4b7a54", "#5a7fa8", "#91628f", "#c97b4a", "#8f2727", "#3f4f73"]
});

const YAUS_WHITE = Object.freeze({
  background: "#ffffff",
  panel: "#f7f4ee",
  text: "#1c1a17",
  muted: "#6b6258",
  accent: "#8b3434",
  border: "#b8b0a2",
  clockFace: "#ffffff",
  clockRim: "#6e6558",
  innerFace: "#f1eee8",
  pointer: "#8b3434",
  moonShadow: "#d7d0c4",
  clockText: "#1c1a17",
  clockMuted: "#6b6258",
  clockAccent: "#8b3434",
  clockBorder: "#b8b0a2",
  clockPointerOutline: "#ffffff",
  clockEventBackground: "#ffffff",
  dayBorder: "#b8b0a2",
  calendarBackground: "#ffffff",
  calendarDayBackground: "#ffffff",
  headerBackground: "#f1eee8",
  headerText: "#1c1a17",
  weekdayColor: "#6b6258",
  eventColor: "#8f2727",
  specialDayColor: "#8b3434",
  currentDayColor: "#8b3434",
  phaseColors: ["#8b3434", "#b38a5d", "#4b7a54", "#5a7fa8", "#91628f", "#c97b4a", "#8f2727", "#3f4f73"]
});

const SOLID_DARK_OPACITY = Object.freeze({
  panelOpacity: 1,
  calendarBackgroundOpacity: 1,
  calendarDayBackgroundOpacity: 0.45,
  headerBackgroundOpacity: 1,
  clockOpacity: 1,
  clockFaceOpacity: 1,
  innerFaceOpacity: 1,
  clockRimOpacity: 1,
  clockBorderOpacity: 1,
  dayBorderOpacity: 0.45
});

const TRANSPARENT_DARK_OPACITY = Object.freeze({
  panelOpacity: 0.72,
  calendarBackgroundOpacity: 0.72,
  calendarDayBackgroundOpacity: 0.3,
  headerBackgroundOpacity: 0.72,
  clockOpacity: 0.92,
  clockFaceOpacity: 0.92,
  innerFaceOpacity: 0.92,
  clockRimOpacity: 0.92,
  clockBorderOpacity: 0.92,
  dayBorderOpacity: 0.4
});

const SOLID_WHITE_OPACITY = Object.freeze({
  panelOpacity: 1,
  calendarBackgroundOpacity: 1,
  calendarDayBackgroundOpacity: 0.65,
  headerBackgroundOpacity: 1,
  clockOpacity: 1,
  clockFaceOpacity: 1,
  innerFaceOpacity: 1,
  clockRimOpacity: 1,
  clockBorderOpacity: 1,
  dayBorderOpacity: 0.55
});

const TRANSPARENT_WHITE_OPACITY = Object.freeze({
  panelOpacity: 0.72,
  calendarBackgroundOpacity: 0.72,
  calendarDayBackgroundOpacity: 0.45,
  headerBackgroundOpacity: 0.72,
  clockOpacity: 0.94,
  clockFaceOpacity: 0.94,
  innerFaceOpacity: 0.94,
  clockRimOpacity: 0.94,
  clockBorderOpacity: 0.94,
  dayBorderOpacity: 0.5
});

/** Complete Phase Clock palettes matching YAUS's global color presets. */
export function yausPhaseClockThemes(baseTheme = {}) {
  const base = baseTheme && typeof baseTheme === "object" ? baseTheme : {};
  const { charsheet: paper, chat: ink } = COLOR_THEME_PRESETS.fieldNotes;
  return [
    {
      id: "yaus-transparent-dark",
      labelKey: "YAUS.PhaseClock.Theme.TransparentDark",
      theme: {
        ...base,
        ...YAUS_DARK,
        ...TRANSPARENT_DARK_OPACITY,
        preset: "yaus-transparent-dark"
      }
    },
    {
      id: "yaus-dark",
      labelKey: "YAUS.PhaseClock.Theme.Dark",
      theme: {
        ...base,
        ...YAUS_DARK,
        ...SOLID_DARK_OPACITY,
        preset: "yaus-dark"
      }
    },
    {
      id: "yaus-white",
      labelKey: "YAUS.PhaseClock.Theme.White",
      theme: {
        ...base,
        ...YAUS_WHITE,
        ...SOLID_WHITE_OPACITY,
        preset: "yaus-white"
      }
    },
    {
      id: "yaus-transparent-white",
      labelKey: "YAUS.PhaseClock.Theme.TransparentWhite",
      theme: {
        ...base,
        ...YAUS_WHITE,
        ...TRANSPARENT_WHITE_OPACITY,
        preset: "yaus-transparent-white"
      }
    },
    {
      id: "yaus-case-file",
      labelKey: "YAUS.PhaseClock.Theme.CaseFile",
      theme: {
        ...base,
        ...SOLID_WHITE_OPACITY,
        preset: "yaus-case-file",
        background: paper.backgroundColor,
        panel: paper.inventoryBackground,
        text: paper.textColor,
        muted: ink.mutedTextColor,
        accent: paper.positiveColor,
        border: ink.borderColor,
        clockFace: paper.backgroundColor,
        clockRim: paper.positiveColor,
        innerFace: paper.inventoryHeaderBackground,
        pointer: paper.negativeColor,
        moonShadow: ink.wrapperBackground,
        clockText: paper.textColor,
        clockMuted: ink.mutedTextColor,
        clockAccent: paper.positiveColor,
        clockBorder: ink.borderColor,
        clockPointerOutline: paper.inventoryBackground,
        clockEventBackground: paper.inventoryBackground,
        dayBorder: ink.borderColor,
        calendarBackground: paper.backgroundColor,
        calendarDayBackground: paper.inventoryBackground,
        headerBackground: paper.inventoryHeaderBackground,
        headerText: ink.headerTextColor,
        weekdayColor: ink.mutedTextColor,
        eventColor: paper.negativeColor,
        specialDayColor: ink.accentTextColor,
        currentDayColor: paper.positiveColor,
        phaseColors: ["#bd8350", "#caab67", "#59856d", "#527993", "#83677a", "#b5754c", "#9e4229", "#335d79"]
      }
    }
  ];
}
