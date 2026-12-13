/** Merge a consequence into an application log, keeping one before/after per path. */
export function mergeAppliedChange(changes, change) {
  if (!change?.uuid) return changes;
  const key = `${change.uuid}|${change.kind}|${change.resourceId ?? ""}`;
  const existing = changes.find(entry =>
    `${entry.uuid}|${entry.kind}|${entry.resourceId ?? ""}` === key);
  if (existing) existing.after = change.after;
  else changes.push({ ...change });
  return changes;
}

/**
 * Inverse of one recorded resource change. The recorded before/after values are
 * the actual values that were written, so overkill and clamping are preserved.
 */
export function revertedValue(change, current, { max = null, clampMax = false } = {}) {
  const before = Number(change?.before) || 0;
  const after = Number(change?.after) || 0;
  const now = Math.max(0, Math.trunc(Number(current) || 0));
  let next = now - (after - before);
  if (next < 0) next = 0;
  if (clampMax && max !== null && max !== undefined && next > now) {
    const cap = Math.max(0, Math.trunc(Number(max) || 0));
    next = now >= cap ? now : Math.min(cap, next);
  }
  return Math.trunc(next);
}

/** Base attack total before the per-target range modifier. */
export function baseAttackTotal(resolved) {
  return Number(resolved?.total ?? 0) - Number(resolved?.rangeModifier ?? 0);
}

/** Final attack total for one target using its own range modifier. */
export function targetAttackTotal(resolved, rangeModifier) {
  return baseAttackTotal(resolved) + (Number(rangeModifier) || 0);
}

/** Group attack result rows by range, preserving first-seen order. */
export function groupAttackTargets(attackTargets = []) {
  const groups = [];
  const byRange = new Map();
  for (const target of attackTargets ?? []) {
    const key = String(target?.range ?? "");
    let group = byRange.get(key);
    if (!group) {
      group = { id: key, label: target?.rangeLabel ?? "", targets: [] };
      byRange.set(key, group);
      groups.push(group);
    }
    group.targets.push(target);
  }
  return groups;
}
