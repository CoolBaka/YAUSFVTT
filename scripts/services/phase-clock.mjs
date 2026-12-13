import { ACTOR_TYPES } from "../config.mjs";
import {
  currentPhaseClockPoint,
  isPhaseClockActive,
  normalizeTimeChange,
  phaseClockApi,
  phaseCountForDay
} from "../helpers/phase-clock.mjs";
import { yausPhaseClockThemes } from "../helpers/phase-clock-themes.mjs";
import { resourceMaxValue } from "../helpers/resources.mjs";
import { revertedValue } from "../helpers/roll-application.mjs";
import {
  clearTimeReplenishLastGain,
  compareTimePoints,
  normalizeTimePoint,
  normalizeTimeReplenish,
  replenishedValue,
  startTimeReplenishClock,
  timeReplenishAnchor,
  timeReplenishDueTicks,
  timeReplenishLastGain
} from "../helpers/time-replenish.mjs";

let initialized = false;

/** Use one GM client for world-time side effects when possible. */
export function isPrimaryActiveGM() {
  if (!globalThis.game?.user?.isGM) return false;
  const activeGM = globalThis.game?.users?.activeGM;
  if (activeGM?.id) return activeGM.id === globalThis.game.user.id;
  return true;
}

function readCustomResourcesUpdate(actor, changes) {
  const current = actor.system.toObject().customResources ?? [];
  const direct = changes["system.customResources"] ?? changes.system?.customResources;
  if (Array.isArray(direct)) return foundry.utils.deepClone(direct);

  const flat = foundry.utils.flattenObject(changes);
  const prefix = "system.customResources.";
  let next = foundry.utils.deepClone(current);
  let changed = false;
  for (const [key, value] of Object.entries(flat)) {
    if (!key.startsWith(prefix)) continue;
    foundry.utils.setProperty(
      next,
      key.slice(prefix.length),
      foundry.utils.deepClone(value)
    );
    changed = true;
  }
  return changed ? next : null;
}

function clearCollectionChanges(changes, path) {
  delete changes[path];
  for (const key of Object.keys(changes)) {
    if (key.startsWith(`${path}.`)) delete changes[key];
  }
  if (!changes.system || typeof changes.system !== "object") return;
  const relative = path.startsWith("system.") ? path.slice("system.".length) : path;
  delete changes.system[relative];
  for (const key of Object.keys(changes.system)) {
    if (key.startsWith(`${relative}.`)) delete changes.system[key];
  }
}

function writeCustomResourcesUpdate(changes, resources) {
  clearCollectionChanges(changes, "system.customResources");
  changes["system.customResources"] = resources;
}

/** Mark the current phase as the recovery anchor whenever a natural resource drops. */
function onPreUpdateActor(actor, changes) {
  if (!isPhaseClockActive()) return;
  if (!ACTOR_TYPES.includes(actor?.type)) return;
  const currentResources = actor.system.toObject().customResources ?? [];
  const hasRecoveringResource = currentResources.some(resource =>
    resource.type === "natural" && resource.timeReplenish?.enabled);
  if (!hasRecoveringResource) return;

  const nextResources = readCustomResourcesUpdate(actor, changes);
  if (!nextResources) return;
  const now = currentPhaseClockPoint();
  if (!now) return;

  const currentById = new Map(currentResources.map(resource => [resource.id, resource]));
  let changed = false;
  for (const resource of nextResources) {
    const previous = currentById.get(resource.id);
    if (!previous) continue;
    if (Number(resource.value) >= Number(previous.value)) continue;
    if (resource.type !== "natural") continue;
    const config = normalizeTimeReplenish(resource.timeReplenish, previous.timeReplenish);
    if (!config.enabled) continue;
    resource.timeReplenish = startTimeReplenishClock(config, now);
    changed = true;
  }
  if (changed) writeCustomResourcesUpdate(changes, nextResources);
}

/** Give enabled resources that are below maximum a starting recovery clock. */
async function primeReplenishClocks() {
  if (!isPrimaryActiveGM()) return;
  const now = currentPhaseClockPoint();
  if (!now) return;
  const updates = [];
  for (const actor of globalThis.game?.actors ?? []) {
    if (!ACTOR_TYPES.includes(actor?.type)) continue;
    const resources = actor.system.toObject().customResources ?? [];
    let changed = false;
    for (const resource of resources) {
      if (resource.type !== "natural") continue;
      const config = normalizeTimeReplenish(resource.timeReplenish);
      if (!config.enabled || timeReplenishAnchor(config)) continue;
      const max = resourceMaxValue(resource, actor);
      if (max === null || Number(resource.value) >= max) continue;
      resource.timeReplenish = startTimeReplenishClock(config, now);
      changed = true;
    }
    if (changed) updates.push({ _id: actor.id, "system.customResources": resources });
  }
  if (updates.length) await Actor.updateDocuments(updates);
}

/** Recover natural resources for the new world time. */
export async function replenishNaturalResources(current) {
  if (!isPrimaryActiveGM()) return;
  const now = normalizeTimePoint(current);
  if (!now) return;
  const phaseCounts = new Map();
  const countForDay = day => {
    if (!phaseCounts.has(day)) phaseCounts.set(day, phaseCountForDay(day));
    return phaseCounts.get(day);
  };
  const updates = [];
  for (const actor of globalThis.game?.actors ?? []) {
    if (!ACTOR_TYPES.includes(actor?.type)) continue;
    const resources = actor.system.toObject().customResources ?? [];
    let changed = false;
    for (const resource of resources) {
      if (resource.type !== "natural") continue;
      const config = normalizeTimeReplenish(resource.timeReplenish);
      if (!config.enabled) continue;
      const due = timeReplenishDueTicks(config, now, countForDay);
      if (due <= 0) continue;
      const max = resourceMaxValue(resource, actor);
      const before = Math.max(0, Number(resource.value) || 0);
      const value = replenishedValue({
        value: before,
        max,
        mode: config.mode
      }, due);
      resource.value = value;
      const nextConfig = {
        ...config,
        processedDay: now.day,
        processedPhase: now.phase
      };
      if (value > before) {
        nextConfig.lastGainDay = now.day;
        nextConfig.lastGainPhase = now.phase;
        nextConfig.lastGainBefore = before;
        nextConfig.lastGainAfter = value;
      }
      resource.timeReplenish = nextConfig;
      changed = true;
    }
    if (changed) updates.push({ _id: actor.id, "system.customResources": resources });
  }
  if (updates.length) await Actor.updateDocuments(updates);
}

/**
 * Undo the actual natural-resource gains produced by one applied time change.
 * Only gains explicitly recorded at that target point are reverted.
 */
export async function revertTimeReplenishment(appliedPoint) {
  const point = normalizeTimePoint(appliedPoint);
  if (!point) return 0;
  const updates = [];
  let reverted = 0;
  for (const actor of globalThis.game?.actors ?? []) {
    if (!ACTOR_TYPES.includes(actor?.type)) continue;
    const resources = actor.system.toObject().customResources ?? [];
    let changed = false;
    for (const resource of resources) {
      if (resource.type !== "natural") continue;
      const config = normalizeTimeReplenish(resource.timeReplenish);
      if (!config.enabled) continue;
      const gain = timeReplenishLastGain(config);
      if (!gain || compareTimePoints(gain, point) !== 0) continue;
      const current = Math.max(0, Number(resource.value) || 0);
      const max = resourceMaxValue(resource, actor);
      const next = revertedValue(
        { before: gain.before, after: gain.after },
        current,
        { max, clampMax: true }
      );
      resource.value = next;
      resource.timeReplenish = clearTimeReplenishLastGain(config);
      reverted += 1;
      changed = true;
    }
    if (changed) updates.push({ _id: actor.id, "system.customResources": resources });
  }
  try {
    if (updates.length) await Actor.updateDocuments(updates);
  } catch {
    throw new Error(globalThis.game.i18n.localize("YAUS.Errors.timeReplenishRevertFailed"));
  }
  return reverted;
}

function onPhaseClockStateChanged({ current } = {}) {
  if (!isPrimaryActiveGM()) return;
  if (!normalizeTimePoint(current)) return;
  void replenishNaturalResources(current).catch(error => {
    console.error("YAUS | Failed to replenish natural resources", error);
  });
}

/** Register YAUS's color presets in Phase Clock's theme dropdown. */
export function registerYausPhaseClockThemes(api = phaseClockApi()) {
  if (!api || typeof api.registerThemePreset !== "function") return [];
  const base = api.getThemePreset?.("default") ?? api.getResolvedTheme?.() ?? {};
  const registered = [];
  for (const preset of yausPhaseClockThemes(base)) {
    try {
      api.registerThemePreset(preset.id, preset.theme, {
        label: globalThis.game.i18n.localize(preset.labelKey)
      });
      registered.push(preset.id);
    } catch (error) {
      console.warn(`YAUS | Failed to register Phase Clock theme "${preset.id}"`, error);
    }
  }
  return registered;
}

/** Advance or rewind the Phase Clock according to a roll's time-change option. */
export async function applyRollTimeChange(rawChange) {
  const change = normalizeTimeChange(rawChange);
  if (!change) return null;
  const api = phaseClockApi();
  if (!api) {
    throw new Error(globalThis.game.i18n.localize("YAUS.Errors.phaseClockUnavailable"));
  }
  const result = change.direction === "revert"
    ? await api.reduceTime(change.phases)
    : await api.advanceTime(change.phases);
  return {
    ...change,
    appliedPoint: normalizeTimePoint(result)
  };
}

export function timeChangeText(change) {
  const normalized = normalizeTimeChange(change);
  if (!normalized) return "";
  return globalThis.game.i18n.format(
    normalized.direction === "revert"
      ? "YAUS.Chat.TimeReverted"
      : "YAUS.Chat.TimeAdvanced",
    { phases: normalized.phases }
  );
}

/** Connect YAUS to Phase Clock once, after the module API is available. */
export function initializePhaseClockIntegration() {
  if (initialized) return true;
  const api = phaseClockApi();
  if (!api) return false;
  initialized = true;
  registerYausPhaseClockThemes(api);
  Hooks.on("preUpdateActor", onPreUpdateActor);
  Hooks.on("phaseClockStateChanged", onPhaseClockStateChanged);
  void primeReplenishClocks().catch(error => {
    console.error("YAUS | Failed to prime natural resource recovery clocks", error);
  });
  return true;
}
