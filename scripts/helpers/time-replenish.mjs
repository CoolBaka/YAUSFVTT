import { revertedValue } from "./roll-application.mjs";

export const TIME_REPLENISH_MODES = Object.freeze(["add", "max"]);
export const TIME_REPLENISH_UNITS = Object.freeze(["days", "phases", "weeks"]);

const MAX_DAY_ITERATIONS = 50000;
const MAX_TICK_ITERATIONS = 100000;

export function defaultTimeReplenish() {
  return {
    enabled: false,
    mode: "add",
    interval: 1,
    unit: "days",
    anchorDay: null,
    anchorPhase: null,
    processedDay: null,
    processedPhase: null,
    lastGainDay: null,
    lastGainPhase: null,
    lastGainBefore: null,
    lastGainAfter: null,
    lastReplenish: null
  };
}

function nullableInteger(value, { min = null } = {}) {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  const integer = Math.trunc(number);
  if (min !== null && integer < min) return null;
  return integer;
}

export function normalizeTimePoint(point) {
  if (!point || typeof point !== "object") return null;
  const day = nullableInteger(point.day);
  const phase = nullableInteger(point.phase, { min: 0 });
  if (day === null || phase === null) return null;
  return { day, phase };
}

function normalizeLastReplenish(raw) {
  if (!raw || typeof raw !== "object") return null;
  const toDay = nullableInteger(raw.toDay);
  const toPhase = nullableInteger(raw.toPhase, { min: 0 });
  const before = nullableInteger(raw.before, { min: 0 });
  const after = nullableInteger(raw.after, { min: 0 });
  if (toDay === null || toPhase === null || before === null || after === null) {
    return null;
  }
  return {
    fromDay: nullableInteger(raw.fromDay),
    fromPhase: nullableInteger(raw.fromPhase, { min: 0 }),
    toDay,
    toPhase,
    before,
    after,
    previousProcessedDay: nullableInteger(raw.previousProcessedDay),
    previousProcessedPhase: nullableInteger(raw.previousProcessedPhase, { min: 0 }),
    previousLastGainDay: nullableInteger(raw.previousLastGainDay),
    previousLastGainPhase: nullableInteger(raw.previousLastGainPhase, { min: 0 }),
    previousLastGainBefore: nullableInteger(raw.previousLastGainBefore, { min: 0 }),
    previousLastGainAfter: nullableInteger(raw.previousLastGainAfter, { min: 0 })
  };
}

/** Merge stored/UI time-replenish fields, preserving internal clock fields. */
export function normalizeTimeReplenish(raw, current = null) {
  const fallback = current ?? defaultTimeReplenish();
  const source = {
    ...fallback,
    ...(raw && typeof raw === "object" ? raw : {})
  };
  const enabled = Boolean(source.enabled);
  const mode = TIME_REPLENISH_MODES.includes(source.mode) ? source.mode : "add";
  const unit = TIME_REPLENISH_UNITS.includes(source.unit) ? source.unit : "days";
  const interval = Math.max(1, Math.trunc(Number(source.interval) || 1));
  const anchorDay = nullableInteger(source.anchorDay);
  const anchorPhase = nullableInteger(source.anchorPhase, { min: 0 });
  const processedDay = nullableInteger(source.processedDay);
  const processedPhase = nullableInteger(source.processedPhase, { min: 0 });
  const lastGainDay = nullableInteger(source.lastGainDay);
  const lastGainPhase = nullableInteger(source.lastGainPhase, { min: 0 });
  const lastGainBefore = nullableInteger(source.lastGainBefore, { min: 0 });
  const lastGainAfter = nullableInteger(source.lastGainAfter, { min: 0 });
  const lastReplenish = normalizeLastReplenish(source.lastReplenish);
  return {
    enabled,
    mode,
    interval,
    unit,
    anchorDay: enabled ? anchorDay : null,
    anchorPhase: enabled ? anchorPhase : null,
    processedDay: enabled ? processedDay : null,
    processedPhase: enabled ? processedPhase : null,
    lastGainDay: enabled ? lastGainDay : null,
    lastGainPhase: enabled ? lastGainPhase : null,
    lastGainBefore: enabled ? lastGainBefore : null,
    lastGainAfter: enabled ? lastGainAfter : null,
    lastReplenish: enabled ? lastReplenish : null
  };
}

export function timeReplenishConfigChanged(next, current) {
  const left = normalizeTimeReplenish(next);
  const right = normalizeTimeReplenish(current);
  return left.enabled !== right.enabled
    || left.mode !== right.mode
    || left.interval !== right.interval
    || left.unit !== right.unit;
}

export function timeReplenishAnchor(config) {
  const normalized = normalizeTimeReplenish(config);
  if (normalized.anchorDay === null || normalized.anchorPhase === null) return null;
  return { day: normalized.anchorDay, phase: normalized.anchorPhase };
}

export function timeReplenishProcessed(config) {
  const normalized = normalizeTimeReplenish(config);
  if (normalized.processedDay === null || normalized.processedPhase === null) return null;
  return { day: normalized.processedDay, phase: normalized.processedPhase };
}

export function startTimeReplenishClock(config, point) {
  const normalized = normalizeTimeReplenish(config);
  const anchor = normalizeTimePoint(point);
  if (!anchor) return normalized;
  return {
    ...normalized,
    anchorDay: anchor.day,
    anchorPhase: anchor.phase,
    processedDay: anchor.day,
    processedPhase: anchor.phase
  };
}

export function clearTimeReplenishClock(config) {
  const normalized = normalizeTimeReplenish(config);
  return {
    ...normalized,
    anchorDay: null,
    anchorPhase: null,
    processedDay: null,
    processedPhase: null,
    lastGainDay: null,
    lastGainPhase: null,
    lastGainBefore: null,
    lastGainAfter: null,
    lastReplenish: null
  };
}

/** The most recent actual recovery gain, including the world time it belongs to. */
export function timeReplenishLastGain(config) {
  const normalized = normalizeTimeReplenish(config);
  if (
    normalized.lastGainDay === null
    || normalized.lastGainPhase === null
    || normalized.lastGainBefore === null
    || normalized.lastGainAfter === null
    || normalized.lastGainAfter <= normalized.lastGainBefore
  ) return null;
  return {
    day: normalized.lastGainDay,
    phase: normalized.lastGainPhase,
    before: normalized.lastGainBefore,
    after: normalized.lastGainAfter
  };
}

export function clearTimeReplenishLastGain(config) {
  const normalized = normalizeTimeReplenish(config);
  return {
    ...normalized,
    lastGainDay: null,
    lastGainPhase: null,
    lastGainBefore: null,
    lastGainAfter: null,
    lastReplenish: null
  };
}

export function timeReplenishLastOperation(config) {
  return normalizeTimeReplenish(config).lastReplenish;
}

/** Whether a recorded replenishment belongs to the time change from -> to. */
export function timeReplenishOperationMatches(operation, { from = null, to = null } = {}) {
  if (!operation || !to) return false;
  if (operation.toDay !== to.day || operation.toPhase !== to.phase) return false;
  if (!from) return true;
  return operation.fromDay === from.day && operation.fromPhase === from.phase;
}

/**
 * Restore the recovery timestamps that existed before a replenishment
 * operation. The operation remains unambiguous even when several time
 * changes land on the same point.
 */
export function restoreTimeReplenishOperation(config, operation) {
  const normalized = normalizeTimeReplenish(config);
  return {
    ...normalized,
    processedDay: operation.previousProcessedDay,
    processedPhase: operation.previousProcessedPhase,
    lastGainDay: operation.previousLastGainDay,
    lastGainPhase: operation.previousLastGainPhase,
    lastGainBefore: operation.previousLastGainBefore,
    lastGainAfter: operation.previousLastGainAfter,
    lastReplenish: null
  };
}

/**
 * Compute the value after reversing the latest recorded replenishment for the
 * time change from -> to. Returns matched=false when there is nothing to undo.
 */
export function revertedReplenishment(config, current, {
  from = null,
  to = null,
  max = null
} = {}) {
  const normalized = normalizeTimeReplenish(config);
  const operation = timeReplenishLastOperation(normalized);
  if (operation) {
    if (!timeReplenishOperationMatches(operation, { from, to })) {
      return { matched: false, value: current, operation: null };
    }
    return {
      matched: true,
      value: revertedValue(
        { before: operation.before, after: operation.after },
        current,
        { max, clampMax: true }
      ),
      operation
    };
  }

  // Compatibility with resources saved before replenishment operations were
  // recorded. These have no previous timestamp snapshot.
  const gain = timeReplenishLastGain(normalized);
  if (!gain || !to || compareTimePoints(gain, to) !== 0) {
    return { matched: false, value: current, operation: null };
  }
  return {
    matched: true,
    value: revertedValue(
      { before: gain.before, after: gain.after },
      current,
      { max, clampMax: true }
    ),
    operation: null
  };
}

export function compareTimePoints(left, right) {
  if (!left || !right) return 0;
  if (left.day !== right.day) return left.day - right.day;
  return left.phase - right.phase;
}

/**
 * Count phase-index steps between two time points. A phase's visual length
 * never affects this count; every phase index is exactly one step.
 */
export function phaseStepsBetween(start, end, phaseCountForDay) {
  const from = normalizeTimePoint(start);
  const to = normalizeTimePoint(end);
  if (!from || !to) return null;
  if (compareTimePoints(to, from) <= 0) return 0;
  if (typeof phaseCountForDay !== "function") return null;
  const startCount = phaseCountForDay(from.day);
  if (!Number.isInteger(startCount) || startCount < 1) return null;
  if (to.day === from.day) {
    return Math.max(0, Math.min(to.phase, startCount - 1) - Math.min(from.phase, startCount - 1));
  }
  if (to.day - from.day > MAX_DAY_ITERATIONS) return null;

  let steps = Math.max(0, startCount - Math.min(from.phase, startCount - 1));
  for (let day = from.day + 1; day < to.day; day += 1) {
    const count = phaseCountForDay(day);
    if (!Number.isInteger(count) || count < 1) return null;
    steps += count;
  }
  const endCount = phaseCountForDay(to.day);
  if (!Number.isInteger(endCount) || endCount < 1) return null;
  steps += Math.max(0, Math.min(to.phase, endCount - 1));
  return steps;
}

/**
 * Number of recovery ticks due at `current` since the stored processed point.
 * Rewinding time never removes resources and never awards retroactively.
 */
export function timeReplenishDueTicks(rawConfig, current, phaseCountForDay) {
  const config = normalizeTimeReplenish(rawConfig);
  if (!config.enabled) return 0;
  const anchor = timeReplenishAnchor(config);
  const processed = timeReplenishProcessed(config) ?? anchor;
  const now = normalizeTimePoint(current);
  if (!anchor || !processed || !now) return 0;
  if (compareTimePoints(now, processed) <= 0) return 0;

  if (config.unit === "phases") {
    const startSteps = phaseStepsBetween(anchor, processed, phaseCountForDay);
    const endSteps = phaseStepsBetween(anchor, now, phaseCountForDay);
    if (startSteps === null || endSteps === null) return 0;
    return Math.max(
      0,
      Math.floor(endSteps / config.interval) - Math.floor(startSteps / config.interval)
    );
  }

  const intervalDays = config.unit === "weeks" ? config.interval * 7 : config.interval;
  const processedOffset = processed.day - anchor.day;
  let tick = Math.max(1, Math.floor(processedOffset / intervalDays));
  let due = 0;
  for (let iteration = 0; iteration < MAX_TICK_ITERATIONS; iteration += 1) {
    const day = anchor.day + tick * intervalDays;
    if (day > now.day) break;
    const count = phaseCountForDay(day);
    if (!Number.isInteger(count) || count < 1) {
      tick += 1;
      continue;
    }
    const phase = Math.min(anchor.phase, count - 1);
    const point = { day, phase };
    if (compareTimePoints(point, processed) <= 0) {
      tick += 1;
      continue;
    }
    if (compareTimePoints(point, now) > 0) break;
    due += 1;
    tick += 1;
  }
  return due;
}

/** Apply recovery ticks without ever reducing a value or exceeding its maximum. */
export function replenishedValue({ value, max = null, mode = "add" } = {}, dueTicks = 0) {
  const current = Math.max(0, Math.trunc(Number(value) || 0));
  const ticks = Math.max(0, Math.trunc(Number(dueTicks) || 0));
  if (ticks <= 0) return current;
  const cap = max === null || max === undefined || String(max).trim() === ""
    ? null
    : Math.max(0, Math.trunc(Number(max) || 0));
  if (mode === "max") {
    if (cap === null || cap <= current) return current;
    return cap;
  }
  if (cap === null) return current + ticks;
  if (cap <= current) return current;
  return Math.min(cap, current + ticks);
}
