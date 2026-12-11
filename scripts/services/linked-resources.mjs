import { syncLinkedQuantities } from "../rules/linked-resources.mjs";

function readCollectionChanges(changes, path, current) {
  const direct = foundry.utils.getProperty(changes, path);
  if (Array.isArray(direct)) {
    return { value: foundry.utils.deepClone(direct), changed: true };
  }

  const flat = foundry.utils.flattenObject(changes);
  const prefix = `${path}.`;
  let value = foundry.utils.deepClone(current ?? []);
  let changed = false;
  for (const [key, entry] of Object.entries(flat)) {
    if (!key.startsWith(prefix)) continue;
    foundry.utils.setProperty(
      value,
      key.slice(prefix.length),
      foundry.utils.deepClone(entry)
    );
    changed = true;
  }
  return { value, changed };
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

/** Synchronize linked equipment quantities and resource values in one update. */
export function synchronizeLinkedResourceQuantities(actor, changes) {
  if (!actor || !changes) return;
  const current = actor.system.toObject();
  const equipment = readCollectionChanges(
    changes,
    "system.equipment",
    current.equipment ?? []
  );
  const resources = readCollectionChanges(
    changes,
    "system.customResources",
    current.customResources ?? []
  );
  if (!equipment.changed && !resources.changed) return;

  const synced = syncLinkedQuantities({
    equipment: equipment.value,
    resources: resources.value,
    equipmentChanged: equipment.changed,
    resourcesChanged: resources.changed
  });
  if (!synced.changed) return;

  clearCollectionChanges(changes, "system.equipment");
  clearCollectionChanges(changes, "system.customResources");
  changes["system.equipment"] = synced.equipment;
  changes["system.customResources"] = synced.resources;
}
