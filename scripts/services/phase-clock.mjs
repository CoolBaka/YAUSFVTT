import { ACTOR_TYPES, SYSTEM_ID } from "../config.mjs";
import {
  currentPhaseClockPoint,
  isPhaseClockActive,
  normalizeTimeChange,
  phaseClockApi,
  phaseCountForDay
} from "../helpers/phase-clock.mjs";
import { yausPhaseClockThemes } from "../helpers/phase-clock-themes.mjs";
import { resourceMaxValue } from "../helpers/resources.mjs";
import {
  clearTimeReplenishLastGain,
  compareTimePoints,
  normalizeTimePoint,
  normalizeTimeReplenish,
  replenishedValue,
  restoreTimeReplenishOperation,
  revertedReplenishment,
  startTimeReplenishClock,
  timeReplenishAnchor,
  timeReplenishDueTicks
} from "../helpers/time-replenish.mjs";
import { YausRuleError } from "../rules/errors.mjs";

let initialized = false;
let replenishQueue = Promise.resolve();

function enqueueReplenish(operation) {
  const run = replenishQueue.then(operation, operation);
  replenishQueue = run.then(() => undefined, () => undefined);
  return run;
}

const replenishHistory = new Map();
const replenishWaiters = new Map();
const REPLENISH_HISTORY_LIMIT = 20;
const REPLENISH_WAIT_TIMEOUT = 5000;

function replenishKey(current, previous = null) {
  const to = normalizeTimePoint(current);
  if (!to) return "";
  const from = normalizeTimePoint(previous);
  return from
    ? `${from.day}:${from.phase}->${to.day}:${to.phase}`
    : `->${to.day}:${to.phase}`;
}

function resolveReplenishWaiters(key) {
  const waiters = replenishWaiters.get(key);
  if (!waiters) return;
  replenishWaiters.delete(key);
  for (const finish of waiters) finish(true);
}

function trackReplenish(current, previous, operation) {
  const key = replenishKey(current, previous);
  if (!key) return operation;
  const settled = Promise.resolve(operation).then(() => true, () => true);
  replenishHistory.set(key, settled);
  settled.then(() => resolveReplenishWaiters(key));
  while (replenishHistory.size > REPLENISH_HISTORY_LIMIT) {
    replenishHistory.delete(replenishHistory.keys().next().value);
  }
  return operation;
}

async function waitForTrackedReplenishment(current, previous = null, timeout = REPLENISH_WAIT_TIMEOUT) {
  const key = replenishKey(current, previous);
  if (!key) return false;
  const existing = replenishHistory.get(key);
  if (existing) {
    await existing;
    return true;
  }
  return new Promise(resolve => {
    let done = false;
    let timer = null;
    const finish = settled => {
      if (done) return;
      done = true;
      if (timer !== null) clearTimeout(timer);
      const waiters = replenishWaiters.get(key);
      if (waiters) {
        waiters.delete(finish);
        if (!waiters.size) replenishWaiters.delete(key);
      }
      resolve(settled);
    };
    timer = setTimeout(() => finish(false), timeout);
    if (!replenishWaiters.has(key)) replenishWaiters.set(key, new Set());
    replenishWaiters.get(key).add(finish);
  });
}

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
function onPreUpdateActor(actor, changes, options) {
  if (options?.yausSkipTimeReplenishReset) return;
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
async function applyReplenishment(current, previous = null) {
  const now = normalizeTimePoint(current);
  if (!now) return 0;
  const from = normalizeTimePoint(previous);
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
        processedPhase: now.phase,
        lastReplenish: {
          fromDay: from?.day ?? null,
          fromPhase: from?.phase ?? null,
          toDay: now.day,
          toPhase: now.phase,
          before,
          after: value,
          previousProcessedDay: config.processedDay,
          previousProcessedPhase: config.processedPhase,
          previousLastGainDay: config.lastGainDay,
          previousLastGainPhase: config.lastGainPhase,
          previousLastGainBefore: config.lastGainBefore,
          previousLastGainAfter: config.lastGainAfter
        }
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
  return updates.length;
}

export async function replenishNaturalResources(current, { previous = null } = {}) {
  if (!isPrimaryActiveGM()) return 0;
  return enqueueReplenish(() => applyReplenishment(current, previous));
}

function normalizeReplenishTarget(raw) {
  if (!raw || typeof raw !== "object") return null;
  const to = normalizeTimePoint(raw.to ?? raw);
  if (!to) return null;
  return {
    from: normalizeTimePoint(raw.from),
    to,
    messageId: typeof raw.messageId === "string" ? raw.messageId : ""
  };
}

/**
 * Undo the actual natural-resource gains produced by one applied time change.
 * Only the latest operation recorded for that change is reverted.
 */
async function applyReversion(target) {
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
      const current = Math.max(0, Number(resource.value) || 0);
      const max = resourceMaxValue(resource, actor);
      const revert = revertedReplenishment(config, current, {
        ...target,
        max
      });
      if (!revert.matched) continue;
      resource.value = revert.value;
      resource.timeReplenish = revert.operation
        ? restoreTimeReplenishOperation(config, revert.operation)
        : clearTimeReplenishLastGain(config);
      reverted += 1;
      changed = true;
    }
    if (changed) updates.push({ _id: actor.id, "system.customResources": resources });
  }
  try {
    if (updates.length) {
      await Actor.updateDocuments(updates, { yausSkipTimeReplenishReset: true });
    }
  } catch {
    throw new YausRuleError("timeReplenishRevertFailed");
  }
  return reverted;
}

export async function revertTimeReplenishment(rawTarget) {
  const target = normalizeReplenishTarget(rawTarget);
  if (!target) return 0;
  if (globalThis.game?.user?.isGM && isPrimaryActiveGM()) {
    return enqueueReplenish(() => applyReversion(target));
  }
  const gm = globalThis.game?.users?.activeGM;
  if (!gm?.active) throw new YausRuleError("noActiveGM");
  try {
    return await gm.query("yaus.revertTimeReplenishment", target, { timeout: 10000 });
  } catch (error) {
    const reason = String(error?.message ?? "");
    if (["noPermission", "noActiveGM"].includes(reason)) {
      throw new YausRuleError(reason);
    }
    throw new YausRuleError("timeReplenishRevertFailed");
  }
}

/** GM query handler for player re-rolls that must undo time-based recovery. */
export async function handleRevertTimeReplenishmentQuery(data = {}, { user } = {}) {
  const target = normalizeReplenishTarget(data);
  if (!target) return 0;
  if (!user?.isGM) {
    const message = target.messageId
      ? globalThis.game?.messages?.get?.(target.messageId)
      : null;
    if (!message) throw new YausRuleError("noPermission");
    let authorized = message.author?.id === user?.id;
    const actorUuid = message.flags?.[SYSTEM_ID]?.roll?.actorUuid;
    if (!authorized && actorUuid && typeof globalThis.fromUuid === "function") {
      try {
        const actor = await globalThis.fromUuid(actorUuid);
        authorized = Boolean(actor?.testUserPermission?.(user, "OWNER"));
      } catch {
        authorized = false;
      }
    }
    if (!authorized) throw new YausRuleError("noPermission");
    const change = message.flags?.[SYSTEM_ID]?.roll?.timeChange;
    const appliedPoint = normalizeTimePoint(change?.appliedPoint);
    const previousPoint = normalizeTimePoint(change?.previousPoint);
    const isCompensatingAdvance = change?.direction === "revert";
    const matchesOriginal = !isCompensatingAdvance
      && appliedPoint
      && compareTimePoints(appliedPoint, target.to) === 0
      && (!previousPoint
        || !target.from
        || compareTimePoints(previousPoint, target.from) === 0);
    const matchesCompensatingAdvance = isCompensatingAdvance
      && appliedPoint
      && target.from
      && compareTimePoints(appliedPoint, target.from) === 0
      && (!previousPoint || compareTimePoints(previousPoint, target.to) === 0);
    if (change?.applied !== true || (!matchesOriginal && !matchesCompensatingAdvance)) {
      throw new YausRuleError("noPermission");
    }
  }
  return enqueueReplenish(() => applyReversion(target));
}

export function handlePhaseClockStateChanged({ current, previous } = {}) {
  if (!isPrimaryActiveGM()) return;
  if (!normalizeTimePoint(current)) return;
  const operation = replenishNaturalResources(current, { previous });
  trackReplenish(current, previous, operation);
  void operation.catch(error => {
    console.error("YAUS | Failed to replenish natural resources", error);
  });
}

/** Wait until the regeneration caused by a time change has finished. */
export async function awaitTimeReplenishment(point, {
  previous = null,
  timeout = REPLENISH_WAIT_TIMEOUT
} = {}) {
  const target = normalizeTimePoint(point);
  if (!target) return false;
  if (globalThis.game?.user?.isGM && isPrimaryActiveGM()) {
    const settled = await waitForTrackedReplenishment(target, previous, timeout);
    if (!settled) {
      console.warn("YAUS | Timed out waiting for time regeneration", target);
    }
    return settled;
  }

  const gm = globalThis.game?.users?.activeGM;
  if (!gm?.active) return false;
  try {
    return await gm.query("yaus.awaitTimeReplenishment", {
      point: target,
      previous: normalizeTimePoint(previous)
    }, { timeout: timeout + 1000 });
  } catch (error) {
    console.warn("YAUS | Failed to wait for time regeneration", error);
    return false;
  }
}

/** GM query handler that waits for a specific time change's regeneration. */
export async function handleAwaitTimeReplenishmentQuery(data = {}, { user } = {}) {
  if (!user?.isGM) throw new YausRuleError("noPermission");
  const target = normalizeTimePoint(data.point);
  if (!target) return false;
  return waitForTrackedReplenishment(target, normalizeTimePoint(data.previous));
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
  const previousPoint = currentPhaseClockPoint();
  const result = change.direction === "revert"
    ? await api.reduceTime(change.phases)
    : await api.advanceTime(change.phases);
  const appliedPoint = normalizeTimePoint(result);
  if (appliedPoint
    && previousPoint
    && compareTimePoints(appliedPoint, previousPoint) !== 0) {
    await awaitTimeReplenishment(appliedPoint, { previous: previousPoint });
  }
  return {
    ...change,
    previousPoint,
    appliedPoint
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
  Hooks.on("phaseClockStateChanged", handlePhaseClockStateChanged);
  void primeReplenishClocks().catch(error => {
    console.error("YAUS | Failed to prime natural resource recovery clocks", error);
  });
  return true;
}
