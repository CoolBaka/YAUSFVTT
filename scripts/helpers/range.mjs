import { RANGE_BANDS } from "../config.mjs";

export function emptyRangeModifiers() {
  return Object.fromEntries(RANGE_BANDS.map(band => [band.id, 0]));
}

export function emptyRangeDisabled() {
  return Object.fromEntries(RANGE_BANDS.map(band => [band.id, false]));
}

export function defaultRangeConfig() {
  return {
    enabled: false,
    defaultRange: "normal",
    modifiers: emptyRangeModifiers(),
    disabled: emptyRangeDisabled()
  };
}

/**
 * Resolve the range configuration stored on a weapon. Ranged weapons always
 * use their range table; special weapons opt in with `rangeEnabled`.
 */
export function itemRangeConfig(item) {
  const weaponType = String(item?.weaponType ?? "");
  const enabled = weaponType === "rangedAgi"
    || weaponType === "rangedStr"
    || (weaponType === "special" && Boolean(item?.rangeEnabled));
  const modifiers = Object.fromEntries(RANGE_BANDS.map(band => [
    band.id,
    Number(item?.rangeModifiers?.[band.id]) || 0
  ]));
  const disabled = Object.fromEntries(RANGE_BANDS.map(band => [
    band.id,
    Boolean(item?.rangeDisabled?.[band.id])
  ]));
  const defaultRange = RANGE_BANDS.some(band => band.id === item?.defaultRange)
    ? item.defaultRange
    : "normal";
  return { enabled, defaultRange, modifiers, disabled };
}

export function rangeBandLabel(bandId) {
  const band = RANGE_BANDS.find(entry => entry.id === bandId);
  return band ? game.i18n.localize(band.labelKey) : "";
}

export function rangeModifierFor(range, bandId) {
  if (!range?.enabled || !bandId) return 0;
  const value = Number(range.modifiers?.[bandId]);
  return Number.isInteger(value) ? value : 0;
}

export function isRangeDisabled(range, bandId) {
  return Boolean(range?.enabled && bandId && range.disabled?.[bandId]);
}

export function rangeOptions(range, selected) {
  return RANGE_BANDS.map(band => ({
    id: band.id,
    label: game.i18n.localize(band.labelKey),
    selected: band.id === selected,
    disabled: isRangeDisabled(range, band.id)
  }));
}

/** Default distance for attack dialogs: CQB without a range table, Normal with one. */
export function defaultRangeBand(range) {
  return range?.enabled ? "normal" : "cqb";
}

export function signedNumber(value) {
  const number = Number(value) || 0;
  if (number > 0) return `+${number}`;
  if (number < 0) return `−${Math.abs(number)}`;
  return "0";
}
