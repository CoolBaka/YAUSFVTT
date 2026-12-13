import { ACTOR_TYPES, NPC_ACTOR_TYPES } from "../config.mjs";
import { normalizeEffects } from "../rules/effects.mjs";
import {
  actorSkillsFromDefaults,
  missingDefaultSkills
} from "../rules/default-skills.mjs";
import { getDefaultSkills, SETTING_KEYS } from "../settings.mjs";
import {
  assertGM,
  ensureSkillName,
  newId
} from "./actor-state.mjs";

async function persistDefaultSkills(skills) {
  assertGM();
  await game.settings.set("yaus", SETTING_KEYS.DEFAULT_SKILLS, skills);
}

export async function createDefaultSkill({
  name,
  professional = false,
  description = "",
  effects = []
} = {}) {
  const skills = getDefaultSkills();
  skills.push({
    id: newId("default-skill"),
    name: ensureSkillName(name),
    professional: Boolean(professional),
    weaponDefault: "",
    description: String(description ?? ""),
    effects: normalizeEffects(effects)
  });
  await persistDefaultSkills(skills);
  return skills.at(-1);
}

export async function updateDefaultSkill(skillId, patch = {}) {
  const skills = getDefaultSkills();
  const index = skills.findIndex(skill => skill.id === skillId);
  if (index < 0) return null;
  const current = skills[index];
  skills[index] = {
    ...current,
    name: patch.name === undefined ? current.name : ensureSkillName(patch.name),
    professional: patch.professional === undefined ? current.professional : Boolean(patch.professional),
    weaponDefault: patch.weaponDefault === undefined
      ? current.weaponDefault ?? ""
      : ["melee", "ranged", "fists", "dodge"].includes(patch.weaponDefault) ? patch.weaponDefault : "",
    description: patch.description === undefined ? current.description : String(patch.description ?? ""),
    effects: patch.effects === undefined ? current.effects : normalizeEffects(patch.effects)
  };
  await persistDefaultSkills(skills);
  return skills[index];
}

/** Set one skill as the melee or ranged weapon default, clearing duplicates. */
export async function updateDefaultSkillWeaponDefault(skillId, value) {
  const skills = getDefaultSkills();
  const index = skills.findIndex(skill => skill.id === skillId);
  if (index < 0) return false;
  const next = ["melee", "ranged", "fists", "dodge"].includes(value) ? value : "";
  for (const skill of skills) {
    if (skill.id === skillId) continue;
    if (next && skill.weaponDefault === next) skill.weaponDefault = "";
  }
  skills[index].weaponDefault = next;
  await persistDefaultSkills(skills);
  return true;
}

export async function removeDefaultSkill(skillId) {
  const skills = getDefaultSkills();
  const next = skills.filter(skill => skill.id !== skillId);
  if (next.length === skills.length) return false;
  await persistDefaultSkills(next);
  return true;
}

/**
 * Add every missing default skill to all actors of one type.
 * Existing skills are matched by ID and by case-insensitive name.
 */
export async function addMissingDefaultSkillsToActors(actorType) {
  assertGM();
  const types = actorType === "character" ? ["character"] : NPC_ACTOR_TYPES;
  const defaults = getDefaultSkills();
  if (!defaults.length) return { actors: 0, skills: 0 };
  const updates = [];
  let skillsAdded = 0;
  for (const actor of game.actors ?? []) {
    if (!types.includes(actor.type)) continue;
    const skills = actor.system.toObject().skills ?? [];
    const missing = missingDefaultSkills(skills, defaults);
    if (!missing.length) continue;
    updates.push({
      _id: actor.id,
      "system.skills": [...skills, ...actorSkillsFromDefaults(missing)]
    });
    skillsAdded += missing.length;
  }
  if (updates.length) await Actor.updateDocuments(updates);
  return { actors: updates.length, skills: skillsAdded };
}

/**
 * Rename every actor-side base skill to the current default skill name.
 * Matching is by stable skill ID; levels, effects, and custom skills are kept.
 */
export async function renameDefaultSkillsOnActors() {
  assertGM();
  const names = new Map(
    getDefaultSkills().map(skill => [skill.id, skill.name])
  );
  if (!names.size) return { actors: 0, skills: 0 };
  const updates = [];
  let renamed = 0;
  for (const actor of game.actors ?? []) {
    if (!ACTOR_TYPES.includes(actor.type)) continue;
    const skills = actor.system.toObject().skills ?? [];
    let changed = false;
    const next = skills.map(skill => {
      const name = names.get(skill.id);
      if (!name || name === skill.name) return skill;
      changed = true;
      renamed += 1;
      return { ...skill, name };
    });
    if (changed) updates.push({ _id: actor.id, "system.skills": next });
  }
  if (updates.length) await Actor.updateDocuments(updates);
  return { actors: updates.length, skills: renamed };
}
