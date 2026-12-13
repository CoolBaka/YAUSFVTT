import { NPC_ACTOR_TYPES, RANGE_BANDS } from "../config.mjs";
import { getBaseNpcAttack } from "../settings.mjs";
import { assertGM, newId } from "./actor-state.mjs";

/** Build the natural attack that every NPC receives by default. */
export function baseNpcAttackData(settings = getBaseNpcAttack()) {
  const rangeModifiers = {};
  const rangeDisabled = {};
  for (const band of RANGE_BANDS) {
    rangeModifiers[band.id] = 0;
    rangeDisabled[band.id] = false;
  }
  return {
    id: newId("attack"),
    name: settings.name,
    description: "",
    attackBonus: 0,
    damage: settings.damage,
    specialParameter: settings.parameterId,
    specialSkill: settings.skillId,
    resourceId: "",
    resourceCost: 0,
    rangeEnabled: false,
    defaultRange: "normal",
    rangeModifiers,
    rangeDisabled,
    critEnabled: false,
    critMode: "doubleDamage",
    critEffects: [],
    critDamage: "",
    baseAttack: true
  };
}

/**
 * Return a new attack list with the base attack added or updated.
 * Null means the actor already matches the configured base attack.
 */
export function updatedBaseNpcAttacks(attacks, settings = getBaseNpcAttack()) {
  const list = Array.isArray(attacks) ? attacks.map(attack => ({ ...attack })) : [];
  const index = list.findIndex(attack => {
    if (attack?.baseAttack === true) return true;
    // Older characters may already carry the configured natural attack without
    // the marker. Treat an exact stat match as the same attack, not a duplicate.
    return String(attack?.name ?? "").trim() === settings.name
      && String(attack?.damage ?? "").trim() === settings.damage
      && String(attack?.specialParameter ?? "") === settings.parameterId
      && String(attack?.specialSkill ?? "") === settings.skillId;
  });
  if (index < 0) {
    list.push(baseNpcAttackData(settings));
    return list;
  }
  const current = list[index];
  const next = {
    ...current,
    baseAttack: true,
    name: settings.name,
    damage: settings.damage,
    specialParameter: settings.parameterId,
    specialSkill: settings.skillId
  };
  if (next.baseAttack === current.baseAttack
    && next.name === current.name
    && next.damage === current.damage
    && next.specialParameter === current.specialParameter
    && next.specialSkill === current.specialSkill) {
    return null;
  }
  list[index] = next;
  return list;
}

/** Add or update the base attack in a prepared actor type-change update. */
export function applyBaseNpcAttackToTypeChange(update, settings = getBaseNpcAttack()) {
  if (!update || !NPC_ACTOR_TYPES.includes(update.type)) return update;
  const attacks = updatedBaseNpcAttacks(update.system?.attacks ?? [], settings);
  if (attacks) update.system.attacks = attacks;
  return update;
}

/** Add or update the base attack on every NPC and Unnamed NPC. */
export async function applyBaseNpcAttackToAll(settings = getBaseNpcAttack()) {
  assertGM();
  const updates = [];
  let added = 0;
  let updated = 0;
  for (const actor of game.actors ?? []) {
    if (!NPC_ACTOR_TYPES.includes(actor.type)) continue;
    const attacks = actor.system.toObject().attacks ?? [];
    const next = updatedBaseNpcAttacks(attacks, settings);
    if (!next) continue;
    updates.push({ _id: actor.id, "system.attacks": next });
    if (next.length > attacks.length) added += 1;
    else updated += 1;
  }
  if (updates.length) await Actor.updateDocuments(updates);
  return { actors: updates.length, added, updated };
}
