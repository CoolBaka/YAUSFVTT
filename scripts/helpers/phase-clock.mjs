export const PHASE_CLOCK_MODULE_ID = "phase-clock";

/** Phase Clock API when the module is active and initialized. */
export function phaseClockApi() {
  const module = globalThis.game?.modules?.get?.(PHASE_CLOCK_MODULE_ID);
  if (module?.active !== true) return null;
  return globalThis.game?.phaseClock
    ?? module.api
    ?? globalThis.CONFIG?.PhaseClock?.api
    ?? null;
}

export function isPhaseClockActive() {
  return Boolean(phaseClockApi());
}

/** Current Phase Clock time as a plain `{ day, phase }` point. */
export function currentPhaseClockPoint() {
  const api = phaseClockApi();
  if (!api) return null;
  const phase = api.getCurrentPhase?.();
  const day = Number(phase?.date?.absoluteDay);
  const index = Number(phase?.index);
  if (!Number.isInteger(day) || !Number.isInteger(index) || index < 0) return null;
  return { day, phase: index };
}

/** Phase count for an absolute day, when the Phase Clock API can provide it. */
export function phaseCountForDay(absoluteDay) {
  const api = phaseClockApi();
  if (!api) return null;
  const day = Number(absoluteDay);
  if (!Number.isInteger(day)) return null;
  if (typeof api.getPhaseCountForDay === "function") {
    const count = Number(api.getPhaseCountForDay(day));
    return Number.isInteger(count) && count > 0 ? count : null;
  }
  const current = api.getCurrentDate?.();
  if (Number(current?.absoluteDay) === day) {
    const count = Number(current?.dayPhaseCount);
    return Number.isInteger(count) && count > 0 ? count : null;
  }
  return null;
}

/** Normalize a UI time-change request. */
export function normalizeTimeChange(raw) {
  if (!raw || typeof raw !== "object") return null;
  const trigger = ["any", "fail", "success"].includes(raw.trigger)
    ? raw.trigger
    : "any";
  const direction = raw.direction === "revert" ? "revert" : "advance";
  const phases = Math.max(1, Math.min(9999, Math.trunc(Number(raw.phases) || 1)));
  return { trigger, direction, phases };
}

/** Whether a resolved roll outcome satisfies the requested time change. */
export function shouldApplyTimeChange(change, outcome) {
  const normalized = normalizeTimeChange(change);
  if (!normalized) return false;
  if (normalized.trigger === "any") return true;
  if (normalized.trigger === "success") {
    return outcome === "success" || outcome === "criticalSuccess";
  }
  return outcome === "failure" || outcome === "criticalFailure";
}
