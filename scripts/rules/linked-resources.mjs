/**
 * Keep equipment quantities and linked resource values in sync.
 *
 * A resource with `linkedItemId` mirrors the quantity of that equipment item.
 * When the equipment changes, resource values follow the item quantities.
 * When resources change, item quantities follow the resource values. If both
 * sides change in one update, the resource value is treated as authoritative.
 *
 * @param {{equipment?: object[], resources?: object[], equipmentChanged?: boolean, resourcesChanged?: boolean}} [source]
 * @returns {{equipment: object[], resources: object[], changed: boolean}}
 */
export function syncLinkedQuantities({
  equipment = [],
  resources = [],
  equipmentChanged = false,
  resourcesChanged = false
} = {}) {
  const nextEquipment = Array.from(equipment ?? []).map(item => ({ ...item }));
  const nextResources = Array.from(resources ?? []).map(resource => ({ ...resource }));
  const hasLinks = nextResources.some(resource => resource.linkedItemId);
  if (!hasLinks) {
    return { equipment: nextEquipment, resources: nextResources, changed: false };
  }

  let changed = false;
  const itemById = new Map(nextEquipment.map(item => [item.id, item]));

  for (const resource of nextResources) {
    if (!resource.linkedItemId || itemById.has(resource.linkedItemId)) continue;
    resource.linkedItemId = "";
    changed = true;
  }

  if (equipmentChanged && !resourcesChanged) {
    for (const resource of nextResources) {
      if (!resource.linkedItemId) continue;
      const item = itemById.get(resource.linkedItemId);
      if (!item) continue;
      const value = Math.max(0, Math.trunc(Number(item.quantity) || 0));
      if (Number(resource.value) !== value) {
        resource.value = value;
        changed = true;
      }
    }
  }

  if (resourcesChanged) {
    const resourceByItem = new Map(
      nextResources
        .filter(resource => resource.linkedItemId)
        .map(resource => [resource.linkedItemId, resource])
    );
    for (const item of nextEquipment) {
      const resource = resourceByItem.get(item.id);
      if (!resource) continue;
      const quantity = Math.max(0, Math.trunc(Number(resource.value) || 0));
      if (Number(item.quantity) !== quantity) {
        item.quantity = quantity;
        changed = true;
      }
    }
  }

  return { equipment: nextEquipment, resources: nextResources, changed };
}
