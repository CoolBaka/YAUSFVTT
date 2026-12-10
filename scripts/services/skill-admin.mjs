import { normalizeEffects } from "../rules/effects.mjs";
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
    description: patch.description === undefined ? current.description : String(patch.description ?? ""),
    effects: patch.effects === undefined ? current.effects : normalizeEffects(patch.effects)
  };
  await persistDefaultSkills(skills);
  return skills[index];
}

export async function removeDefaultSkill(skillId) {
  const skills = getDefaultSkills();
  const next = skills.filter(skill => skill.id !== skillId);
  if (next.length === skills.length) return false;
  await persistDefaultSkills(next);
  return true;
}
