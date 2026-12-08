import { YausRuleError } from "../rules/errors.mjs";
import {
  assertCanEdit,
  ensureSkillName,
  newId,
  plainSkills
} from "./actor-state.mjs";

export async function addFeature(actor, { name, kind = "positive", description = "" } = {}) {
  assertCanEdit(actor);
  const features = actor.system.toObject().features ?? [];
  features.push({
    id: newId("feature"),
    name: ensureSkillName(name),
    kind: ["positive", "negative", "temporary"].includes(kind) ? kind : "positive",
    description: String(description ?? "")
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
    description: patch.description === undefined ? current.description : String(patch.description ?? "")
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

export async function addEquipment(actor, { name, description = "" } = {}) {
  assertCanEdit(actor);
  const equipment = actor.system.toObject().equipment ?? [];
  equipment.push({
    id: newId("equipment"),
    name: ensureSkillName(name),
    description: String(description ?? "")
  });
  await actor.update({ "system.equipment": equipment });
}

export async function updateEquipment(actor, equipmentId, patch = {}) {
  assertCanEdit(actor);
  const equipment = actor.system.toObject().equipment ?? [];
  const index = equipment.findIndex(entry => entry.id === equipmentId);
  if (index < 0) throw new YausRuleError("unknownEquipment");
  const current = equipment[index];
  equipment[index] = {
    ...current,
    name: patch.name === undefined ? current.name : ensureSkillName(patch.name),
    description: patch.description === undefined ? current.description : String(patch.description ?? "")
  };
  await actor.update({ "system.equipment": equipment });
}

export async function deleteEquipment(actor, equipmentId) {
  assertCanEdit(actor);
  const equipment = actor.system.toObject().equipment ?? [];
  if (!equipment.some(entry => entry.id === equipmentId)) {
    throw new YausRuleError("unknownEquipment");
  }
  await actor.update({
    "system.equipment": equipment.filter(entry => entry.id !== equipmentId)
  });
}
