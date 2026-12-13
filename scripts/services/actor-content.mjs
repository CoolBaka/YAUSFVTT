import {
  CRIT_MODES,
  ITEM_TYPES,
  RANGE_BANDS,
  RESOURCE_MAX_MODES,
  RESOURCE_TYPES,
  WEAPON_TYPES
} from "../config.mjs";
import { YausRuleError } from "../rules/errors.mjs";
import { normalizeEffects } from "../rules/effects.mjs";
import {
  normalizeEquippedOrder,
  swapEquippedOrder
} from "../helpers/equipment-order.mjs";
import { swapEntriesById } from "../helpers/sortable.mjs";
import { resourceMaxValue } from "../helpers/resources.mjs";
import { currentPhaseClockPoint } from "../helpers/phase-clock.mjs";
import {
  clearTimeReplenishClock,
  normalizeTimeReplenish,
  startTimeReplenishClock,
  timeReplenishConfigChanged
} from "../helpers/time-replenish.mjs";
import { syncBarBrawlResourceIndices } from "./bar-brawl-resources.mjs";
import {
  assertCanEdit,
  ensureSkillName,
  newId
} from "./actor-state.mjs";

export async function addFeature(actor, {
  name,
  kind = "positive",
  description = "",
  icon = "",
  addedOn = "",
  removedOn = "",
  effects = []
} = {}) {
  assertCanEdit(actor);
  const features = actor.system.toObject().features ?? [];
  features.push({
    id: newId("feature"),
    name: ensureSkillName(name),
    kind: ["positive", "negative", "temporary"].includes(kind) ? kind : "positive",
    description: String(description ?? ""),
    icon: String(icon ?? ""),
    addedOn: String(addedOn ?? ""),
    removedOn: String(removedOn ?? ""),
    effects: normalizeEffects(effects)
  });
  await actor.update({ "system.features": features });
}

export async function updateFeature(actor, featureId, patch = {}) {
  assertCanEdit(actor);
  const features = actor.system.toObject().features ?? [];
  const index = features.findIndex(feature => feature.id === featureId);
  if (index < 0) throw new YausRuleError("unknownFeature");
  const current = features[index];
  features[index] = {
    ...current,
    name: patch.name === undefined ? current.name : ensureSkillName(patch.name),
    kind: ["positive", "negative", "temporary"].includes(patch.kind) ? patch.kind : current.kind,
    description: patch.description === undefined ? current.description : String(patch.description ?? ""),
    icon: patch.icon === undefined ? current.icon ?? "" : String(patch.icon ?? ""),
    addedOn: patch.addedOn === undefined ? current.addedOn ?? "" : String(patch.addedOn ?? ""),
    removedOn: patch.removedOn === undefined ? current.removedOn ?? "" : String(patch.removedOn ?? ""),
    effects: patch.effects === undefined ? current.effects : normalizeEffects(patch.effects)
  };
  await actor.update({ "system.features": features });
}

export async function deleteFeature(actor, featureId) {
  assertCanEdit(actor);
  const features = actor.system.toObject().features ?? [];
  if (!features.some(feature => feature.id === featureId)) {
    throw new YausRuleError("unknownFeature");
  }
  await actor.update({
    "system.features": features.filter(feature => feature.id !== featureId)
  });
}

/** Swap two feature positions without changing their data. */
export async function reorderFeature(actor, featureId, targetId) {
  assertCanEdit(actor);
  const features = actor.system.toObject().features ?? [];
  const next = swapEntriesById(features, featureId, targetId);
  if (!next) return false;
  await actor.update({ "system.features": next });
  return true;
}

function normalizeResourceData(data, current = {}, actor = null) {
  const pick = key => data[key] === undefined ? current[key] : data[key];
  const rawMax = pick("max");
  const max = rawMax === null || rawMax === undefined || String(rawMax).trim() === ""
    ? null
    : Number(rawMax);
  const value = Number(pick("value") ?? 0);
  if (!Number.isInteger(value) || value < 0) throw new YausRuleError("invalidNumber");
  if (max !== null && (!Number.isInteger(max) || max < 0)) {
    throw new YausRuleError("invalidNumber");
  }
  const type = RESOURCE_TYPES.includes(pick("type")) ? pick("type") : "ordinary";
  const maxMode = RESOURCE_MAX_MODES.includes(pick("maxMode"))
    ? pick("maxMode")
    : "fixed";
  const maxSource = maxMode === "fixed" ? "" : String(pick("maxSource") ?? "");
  const currentTime = normalizeTimeReplenish(current.timeReplenish);
  let timeReplenish = normalizeTimeReplenish(
    data.timeReplenish ?? current.timeReplenish,
    currentTime
  );
  if (type !== "natural") {
    timeReplenish = clearTimeReplenishClock({
      ...timeReplenish,
      enabled: false
    });
  } else if (timeReplenish.enabled) {
    const configChanged = timeReplenishConfigChanged(timeReplenish, currentTime)
      || current.type !== "natural";
    if (configChanged) {
      const candidate = { ...current, type, value, max, maxMode, maxSource };
      const maxValue = resourceMaxValue(candidate, actor);
      const now = currentPhaseClockPoint();
      timeReplenish = maxValue !== null && value < maxValue && now
        ? startTimeReplenishClock(timeReplenish, now)
        : clearTimeReplenishClock(timeReplenish);
    }
  }
  return {
    id: current.id ?? newId("resource"),
    name: ensureSkillName(pick("name")),
    description: String(pick("description") ?? ""),
    type,
    value,
    max,
    maxMode,
    maxSource,
    linkedItemId: String(pick("linkedItemId") ?? ""),
    timeReplenish
  };
}

export async function addResource(actor, data = {}) {
  assertCanEdit(actor);
  const resources = actor.system.toObject().customResources ?? [];
  const previous = resources.map(resource => ({ ...resource }));
  resources.push(normalizeResourceData(data, {}, actor));
  await actor.update({ "system.customResources": resources });
  await syncBarBrawlResourceIndices(actor, previous).catch(error => {
    console.warn("YAUS | Failed to synchronize Bar Brawl resource indexes", error);
  });
  return resources.at(-1).id;
}

export async function updateResource(actor, resourceId, patch = {}) {
  assertCanEdit(actor);
  const resources = actor.system.toObject().customResources ?? [];
  const index = resources.findIndex(entry => entry.id === resourceId);
  if (index < 0) throw new YausRuleError("unknownResource");
  resources[index] = normalizeResourceData(patch, resources[index], actor);
  await actor.update({ "system.customResources": resources });
}

/** Swap two same-type custom resources without changing their data. */
export async function reorderResource(actor, resourceId, targetId) {
  assertCanEdit(actor);
  const resources = actor.system.toObject().customResources ?? [];
  const previous = resources.map(resource => ({ ...resource }));
  const source = resources.find(entry => entry.id === resourceId);
  const target = resources.find(entry => entry.id === targetId);
  const kind = resource => (resource?.type === "natural" ? "natural" : "ordinary");
  if (!source || !target || kind(source) !== kind(target)) return false;
  const next = swapEntriesById(resources, resourceId, targetId);
  if (!next) return false;
  await actor.update({ "system.customResources": next });
  await syncBarBrawlResourceIndices(actor, previous).catch(error => {
    console.warn("YAUS | Failed to synchronize Bar Brawl resource indexes", error);
  });
  return true;
}

export async function deleteResource(actor, resourceId) {
  assertCanEdit(actor);
  const resources = actor.system.toObject().customResources ?? [];
  if (!resources.some(entry => entry.id === resourceId)) {
    throw new YausRuleError("unknownResource");
  }
  const previous = resources.map(resource => ({ ...resource }));
  const unlink = entry => {
    if (entry.resourceId !== resourceId) return entry;
    return { ...entry, resourceId: "", resourceCost: 0 };
  };
  const attacks = (actor.system.toObject().attacks ?? []).map(unlink);
  const equipment = (actor.system.toObject().equipment ?? []).map(unlink);
  await actor.update({
    "system.customResources": resources.filter(entry => entry.id !== resourceId),
    "system.attacks": attacks,
    "system.equipment": equipment
  });
  await syncBarBrawlResourceIndices(actor, previous).catch(error => {
    console.warn("YAUS | Failed to synchronize Bar Brawl resource indexes", error);
  });
}

function integerField(value, fallback, { min = null } = {}) {
  const number = Number(value ?? fallback ?? 0);
  if (!Number.isInteger(number) || (min !== null && number < min)) {
    throw new YausRuleError("invalidItem");
  }
  return number;
}

function normalizeDamageFormula(value) {
  const formula = String(value ?? "").trim();
  if (!formula) return "";
  if (formula.length > 120) throw new YausRuleError("invalidItem");
  if (typeof Roll !== "undefined" && !Roll.validate(formula)) {
    throw new YausRuleError("invalidItem");
  }
  return formula;
}

function normalizeItemData(data, current = {}) {
  const pick = key => data[key] === undefined ? current[key] : data[key];
  const type = ITEM_TYPES.includes(pick("type")) ? pick("type") : "misc";
  const weaponType = WEAPON_TYPES.includes(pick("weaponType"))
    ? pick("weaponType")
    : "meleeAgi";
  return {
    id: current.id ?? newId("item"),
    name: ensureSkillName(pick("name")),
    description: String(pick("description") ?? ""),
    type,
    quantity: integerField(pick("quantity"), 1, { min: 0 }),
    img: String(pick("img") ?? ""),
    equipped: Boolean(current.equipped),
    defense: type === "armor" ? integerField(pick("defense"), 0) : 0,
    weaponType,
    attackBonus: integerField(pick("attackBonus"), 0),
    damage: normalizeDamageFormula(pick("damage")),
    specialParameter: String(pick("specialParameter") ?? ""),
    specialSkill: String(pick("specialSkill") ?? ""),
    resourceId: String(pick("resourceId") ?? ""),
    resourceCost: integerField(pick("resourceCost"), 0, { min: 0 }),
    rangeEnabled: Boolean(pick("rangeEnabled")),
    defaultRange: RANGE_BANDS.some(band => band.id === pick("defaultRange"))
      ? pick("defaultRange")
      : "normal",
    rangeModifiers: Object.fromEntries(RANGE_BANDS.map(band => [
      band.id,
      integerField(pick("rangeModifiers")?.[band.id], 0)
    ])),
    rangeDisabled: Object.fromEntries(RANGE_BANDS.map(band => [
      band.id,
      Boolean(pick("rangeDisabled")?.[band.id])
    ])),
    critEnabled: Boolean(pick("critEnabled")),
    critMode: CRIT_MODES.includes(pick("critMode")) ? pick("critMode") : "doubleDamage",
    critEffects: normalizeEffects(pick("critEffects") ?? []),
    critDamage: normalizeDamageFormula(pick("critDamage")),
    effects: normalizeEffects(pick("effects") ?? [])
  };
}

export async function addItem(actor, data = {}) {
  assertCanEdit(actor);
  const equipment = actor.system.toObject().equipment ?? [];
  equipment.push(normalizeItemData(data));
  await actor.update({ "system.equipment": equipment });
  return equipment.at(-1).id;
}

function compareInventoryItems(left, right) {
  const leftRank = ITEM_TYPES.indexOf(left.type);
  const rightRank = ITEM_TYPES.indexOf(right.type);
  const normalizedLeft = leftRank < 0 ? ITEM_TYPES.length : leftRank;
  const normalizedRight = rightRank < 0 ? ITEM_TYPES.length : rightRank;
  if (normalizedLeft !== normalizedRight) return normalizedLeft - normalizedRight;
  return String(left.name ?? "").localeCompare(
    String(right.name ?? ""),
    undefined,
    { sensitivity: "base", numeric: true }
  );
}

/** Sort equipment by type order, then alphabetically by item name. */
export async function sortInventory(actor) {
  assertCanEdit(actor);
  const equipment = actor.system.toObject().equipment ?? [];
  equipment.sort(compareInventoryItems);
  await actor.update({ "system.equipment": equipment });
}

/** Move an inventory item to the position of another item in the same actor. */
export async function reorderInventoryItem(actor, itemId, targetId) {
  assertCanEdit(actor);
  const equipment = actor.system.toObject().equipment ?? [];
  const sourceIndex = equipment.findIndex(entry => entry.id === itemId);
  if (sourceIndex < 0) throw new YausRuleError("unknownItem");
  const targetIndex = equipment.findIndex(entry => entry.id === targetId);
  if (targetIndex < 0 || sourceIndex === targetIndex) return false;
  const [moved] = equipment.splice(sourceIndex, 1);
  equipment.splice(Math.min(targetIndex, equipment.length), 0, moved);
  await actor.update({ "system.equipment": equipment });
  return true;
}

export async function updateItem(actor, itemId, patch = {}) {
  assertCanEdit(actor);
  const equipment = actor.system.toObject().equipment ?? [];
  const index = equipment.findIndex(entry => entry.id === itemId);
  if (index < 0) throw new YausRuleError("unknownItem");
  equipment[index] = normalizeItemData(patch, equipment[index]);
  await actor.update({ "system.equipment": equipment });
}

/** Swap two equipped-item positions without changing their data. */
export async function reorderEquippedItem(actor, itemId, targetId) {
  assertCanEdit(actor);
  return reorderEquippedRow(actor, `item:${itemId}`, `item:${targetId}`);
}

/** Swap any two rows in the combined equipped items/attacks order. */
export async function reorderEquippedRow(actor, sourceKey, targetKey) {
  assertCanEdit(actor);
  const system = actor.system.toObject();
  const order = normalizeEquippedOrder(
    system.equippedOrder,
    system.attacks ?? [],
    system.equipment ?? []
  );
  const next = swapEquippedOrder(order, sourceKey, targetKey);
  if (!next) return false;
  await actor.update({ "system.equippedOrder": next });
  return true;
}

export async function deleteItem(actor, itemId) {
  assertCanEdit(actor);
  const equipment = actor.system.toObject().equipment ?? [];
  if (!equipment.some(entry => entry.id === itemId)) {
    throw new YausRuleError("unknownItem");
  }
  const resources = actor.system.toObject().customResources ?? [];
  let resourcesChanged = false;
  for (let index = 0; index < resources.length; index += 1) {
    if (resources[index].linkedItemId !== itemId) continue;
    resources[index] = { ...resources[index], linkedItemId: "" };
    resourcesChanged = true;
  }
  const update = {
    "system.equipment": equipment.filter(entry => entry.id !== itemId)
  };
  if (resourcesChanged) update["system.customResources"] = resources;
  await actor.update(update);
}

export async function toggleItemEquipped(actor, itemId) {
  assertCanEdit(actor);
  const equipment = actor.system.toObject().equipment ?? [];
  const index = equipment.findIndex(entry => entry.id === itemId);
  if (index < 0) throw new YausRuleError("unknownItem");
  equipment[index] = { ...equipment[index], equipped: !equipment[index].equipped };
  await actor.update({ "system.equipment": equipment });
  return equipment[index];
}

function normalizeAttackData(data, current = {}) {
  const pick = key => data[key] === undefined ? current[key] : data[key];
  return {
    id: current.id ?? newId("attack"),
    name: ensureSkillName(pick("name")),
    description: String(pick("description") ?? ""),
    attackBonus: integerField(pick("attackBonus"), 0),
    damage: normalizeDamageFormula(pick("damage")),
    specialParameter: String(pick("specialParameter") ?? ""),
    specialSkill: String(pick("specialSkill") ?? ""),
    resourceId: String(pick("resourceId") ?? ""),
    resourceCost: integerField(pick("resourceCost"), 0, { min: 0 }),
    rangeEnabled: Boolean(pick("rangeEnabled")),
    defaultRange: RANGE_BANDS.some(band => band.id === pick("defaultRange"))
      ? pick("defaultRange")
      : "normal",
    rangeModifiers: Object.fromEntries(RANGE_BANDS.map(band => [
      band.id,
      integerField(pick("rangeModifiers")?.[band.id], 0)
    ])),
    rangeDisabled: Object.fromEntries(RANGE_BANDS.map(band => [
      band.id,
      Boolean(pick("rangeDisabled")?.[band.id])
    ])),
    critEnabled: Boolean(pick("critEnabled")),
    critMode: CRIT_MODES.includes(pick("critMode")) ? pick("critMode") : "doubleDamage",
    critEffects: normalizeEffects(pick("critEffects") ?? []),
    critDamage: normalizeDamageFormula(pick("critDamage")),
    baseAttack: Boolean(pick("baseAttack"))
  };
}

export async function addAttack(actor, data = {}) {
  assertCanEdit(actor);
  const attacks = actor.system.toObject().attacks ?? [];
  attacks.push(normalizeAttackData(data));
  await actor.update({ "system.attacks": attacks });
  return attacks.at(-1).id;
}

export async function updateAttack(actor, attackId, patch = {}) {
  assertCanEdit(actor);
  const attacks = actor.system.toObject().attacks ?? [];
  const index = attacks.findIndex(entry => entry.id === attackId);
  if (index < 0) throw new YausRuleError("unknownAttack");
  attacks[index] = normalizeAttackData(patch, attacks[index]);
  await actor.update({ "system.attacks": attacks });
}

export async function deleteAttack(actor, attackId) {
  assertCanEdit(actor);
  const attacks = actor.system.toObject().attacks ?? [];
  if (!attacks.some(entry => entry.id === attackId)) {
    throw new YausRuleError("unknownAttack");
  }
  await actor.update({
    "system.attacks": attacks.filter(entry => entry.id !== attackId)
  });
}

/** Swap two custom attack positions without changing their data. */
export async function reorderAttack(actor, attackId, targetId) {
  assertCanEdit(actor);
  return reorderEquippedRow(actor, `attack:${attackId}`, `attack:${targetId}`);
}
