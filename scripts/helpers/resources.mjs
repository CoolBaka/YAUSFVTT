import { RESOURCE_TYPES } from "../config.mjs";

export function isResourceType(type) {
  return RESOURCE_TYPES.includes(type);
}

export function resourceTypeLabel(type) {
  return game.i18n.localize(`YAUS.ResourceType.${isResourceType(type) ? type : "ordinary"}`);
}

export function resourceHasMax(resource) {
  return resource?.max !== null && resource?.max !== undefined && resource?.max !== "";
}

export function resourceValueText(resource) {
  const value = Math.max(0, Number(resource?.value) || 0);
  return resourceHasMax(resource)
    ? `${value} / ${Math.max(0, Number(resource.max) || 0)}`
    : String(value);
}

/**
 * Attach stable array indexes to actor resources so inline form fields keep
 * pointing at the original entry after display sorting.
 */
export function resourceEntries(resources = []) {
  return Array.from(resources ?? []).map((resource, index) => ({
    ...resource,
    index,
    hasMax: resourceHasMax(resource),
    typeLabel: resourceTypeLabel(resource.type)
  }));
}

/** Natural resources first, preserving their insertion order. */
export function sortedResourceEntries(resources = []) {
  return resourceEntries(resources).sort((left, right) => {
    const leftKind = left.type === "natural" ? 0 : 1;
    const rightKind = right.type === "natural" ? 0 : 1;
    return leftKind - rightKind || left.index - right.index;
  });
}

export function resourceOptions(resources = []) {
  return sortedResourceEntries(resources).map(resource => ({
    id: resource.id,
    name: resource.name,
    value: Math.max(0, Number(resource.value) || 0),
    max: resource.hasMax ? Number(resource.max) : null,
    hasMax: resource.hasMax,
    label: `${resource.name} (${resourceValueText(resource)})`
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
