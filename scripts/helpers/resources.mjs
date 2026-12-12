import { RESOURCE_MAX_MODES, RESOURCE_TYPES } from "../config.mjs";

export function isResourceType(type) {
  return RESOURCE_TYPES.includes(type);
}

export function resourceTypeLabel(type) {
  return game.i18n.localize(`YAUS.ResourceType.${isResourceType(type) ? type : "ordinary"}`);
}

/** Stored maximum mode, defaulting legacy resources to a fixed maximum. */
export function resourceMaxMode(resource) {
  return RESOURCE_MAX_MODES.includes(resource?.maxMode) ? resource.maxMode : "fixed";
}

/** Source ID for parameter/skill maximums; empty for fixed maximums. */
export function resourceMaxSource(resource) {
  return resourceMaxMode(resource) === "fixed"
    ? ""
    : String(resource?.maxSource ?? "");
}

function nonnegative(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.trunc(number)) : null;
}

/** Resolve a parameter or skill value used as a resource maximum. */
export function resourceSourceMax(actor, mode, source) {
  if (!source) return null;
  if (mode === "parameter") {
    const value = actor?.system?.parameterValues?.[source]
      ?? actor?.system?.parameters?.[source];
    return nonnegative(value);
  }
  if (mode === "skill") {
    const skill = (actor?.system?.skills ?? []).find(entry => entry.id === source);
    return nonnegative(skill?.level);
  }
  return null;
}

/** Effective resource maximum, including parameter- and skill-based maximums. */
export function resourceMaxValue(resource, actor = null) {
  const mode = resourceMaxMode(resource);
  if (mode === "parameter" || mode === "skill") {
    return resourceSourceMax(actor, mode, resourceMaxSource(resource));
  }
  if (resource?.max === null || resource?.max === undefined || String(resource.max).trim() === "") {
    return null;
  }
  return nonnegative(resource.max);
}

export function resourceHasMax(resource, actor = null) {
  return resourceMaxValue(resource, actor) !== null;
}

export function resourceValueText(resource, actor = null) {
  const value = Math.max(0, Number(resource?.value) || 0);
  const max = resourceMaxValue(resource, actor);
  return max === null ? String(value) : `${value} / ${max}`;
}

/**
 * Attach stable array indexes to actor resources so inline form fields keep
 * pointing at the original entry after display sorting.
 */
export function resourceEntries(resources = [], actor = null) {
  return Array.from(resources ?? []).map((resource, index) => {
    const effectiveMax = resourceMaxValue(resource, actor);
    return {
      ...resource,
      index,
      effectiveMax,
      hasMax: effectiveMax !== null,
      typeLabel: resourceTypeLabel(resource.type)
    };
  });
}

/** Natural resources first, preserving their insertion order. */
export function sortedResourceEntries(resources = [], actor = null) {
  return resourceEntries(resources, actor).sort((left, right) => {
    const leftKind = left.type === "natural" ? 0 : 1;
    const rightKind = right.type === "natural" ? 0 : 1;
    return leftKind - rightKind || left.index - right.index;
  });
}

export function resourceOptions(resources = [], actor = null) {
  return sortedResourceEntries(resources, actor).map(resource => ({
    id: resource.id,
    name: resource.name,
    value: Math.max(0, Number(resource.value) || 0),
    max: resource.effectiveMax,
    hasMax: resource.hasMax,
    label: `${resource.name} (${resourceValueText(resource, actor)})`
  }));
}

export function findResource(resources = [], id) {
  if (!id) return null;
  return Array.from(resources ?? []).find(resource => resource.id === id) ?? null;
}

export function resourceUseText(resource, cost) {
  const amount = Math.max(0, Number(cost) || 0);
  if (!resource || amount <= 0) return "";
  return game.i18n.format("YAUS.Equipped.ResourceUse", {
    name: resource.name,
    cost: amount
  });
}
