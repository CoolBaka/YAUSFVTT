/** The action overlay reserves 8 characters for a resource value. */
export const ACTION_RESOURCE_DISPLAY_LENGTH = 8;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Builds the compact resource-bar context used by the actor action overlay.
 * Resource values are planned for an eight-character slot (`99 / 99`).
 */
export function actionResourceContext({
  id,
  name = "",
  path = "",
  value = 0,
  max = null,
  description = "",
  editable = true
} = {}) {
  const numericValue = Math.max(0, Math.trunc(Number(value) || 0));
  const hasMax = max !== null && max !== undefined && Number.isFinite(Number(max));
  const numericMax = hasMax ? Math.max(0, Math.trunc(Number(max) || 0)) : null;
  const text = hasMax ? `${numericValue} / ${numericMax}` : String(numericValue);
  const textLength = text.length;
  const percent = hasMax && numericMax > 0
    ? clamp(Math.round((numericValue / numericMax) * 100), 0, 100)
    : (numericValue > 0 ? 100 : 0);
  return {
    id,
    name,
    path,
    description,
    value: numericValue,
    max: numericMax,
    hasMax,
    textLength,
    percent,
    showIncrease: editable && textLength < ACTION_RESOURCE_DISPLAY_LENGTH,
    showDecrease: editable && textLength < ACTION_RESOURCE_DISPLAY_LENGTH - 1,
    canIncrease: editable && (!hasMax || numericValue < numericMax),
    canDecrease: editable && numericValue > 0,
    editable
  };
}
