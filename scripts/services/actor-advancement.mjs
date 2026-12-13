import { MAX_SKILL_LEVEL, isNpcActorType } from "../config.mjs";
import { YausRuleError } from "../rules/errors.mjs";
import { collectSkillEffectTotals, normalizeEffects } from "../rules/effects.mjs";
import { swapEntriesById } from "../helpers/sortable.mjs";
import {
  parameterStepCost,
  parameterStepRefund,
  paymentTarget,
  skillRemovalRefund,
  skillStepCost,
  skillStepRefund,
  skillTotalCost,
  PHASES
} from "../rules/advancement.mjs";
import {
  BASE_PARAMETER_MAX,
  parameterMaximum,
  parameterMinimum,
  readParameterValue
} from "../rules/parameters.mjs";
import {
  assertCanEdit,
  assertGM,
  assertSufficientFunds,
  availablePayment,
  currentMultiplier,
  currentPhase,
  definitionFor,
  ensureSkillName,
  findSkill,
  newId,
  numericInteger,
  paymentUpdate,
  plainParameters,
  plainSkills,
  professionalCount
} from "./actor-state.mjs";
import {
  getAdvancementMultiplier,
  getParameterDefinitions,
  getParameterLimit,
  getProfessionalSkillLimit
} from "../settings.mjs";

/**
 * Increase a parameter by one using the current phase economy.
 */
export async function increaseParameter(actor, parameterId) {
  assertCanEdit(actor);
  const definition = definitionFor(parameterId);
  if (!definition) throw new YausRuleError("unknownParameter");

  const value = readParameterValue(actor.system.parameters, definition);
  const phase = currentPhase(actor);
  const max = parameterMaximum(
    definition,
    phase === PHASES.CREATION ? BASE_PARAMETER_MAX : getParameterLimit()
  );
  if (value >= max) throw new YausRuleError("parameterAtMaximum");

  const parameters = plainParameters(actor);
  parameters[parameterId] = value + 1;
  const update = { "system.parameters": parameters };
  if (!isNpcActorType(actor.type)) {
    const multiplier = currentMultiplier();
    const cost = parameterStepCost(value + 1, { phase, multiplier });
    const target = paymentTarget(phase, "parameter");
    assertSufficientFunds(actor, target.path, cost);
    Object.assign(
      update,
      paymentUpdate(target.path, availablePayment(actor, target.path) - cost)
    );
  }
  await actor.update(update);
}

/**
 * Decrease a parameter by one and refund the current level's full cost.
 */
export async function decreaseParameter(actor, parameterId) {
  assertCanEdit(actor);
  const definition = definitionFor(parameterId);
  if (!definition) throw new YausRuleError("unknownParameter");

  const value = readParameterValue(actor.system.parameters, definition);
  const min = parameterMinimum(definition);
  if (value <= min) throw new YausRuleError("parameterAtMinimum");

  const parameters = plainParameters(actor);
  parameters[parameterId] = value - 1;
  const update = { "system.parameters": parameters };
  if (!isNpcActorType(actor.type)) {
    const phase = currentPhase(actor);
    const multiplier = currentMultiplier();
    const refund = parameterStepRefund(value, { phase, multiplier });
    const target = paymentTarget(phase, "parameter");
    Object.assign(
      update,
      paymentUpdate(target.path, availablePayment(actor, target.path) + refund)
    );
  }
  await actor.update(update);
}

/**
 * Increase a skill using the current phase economy.
 */
export async function increaseSkill(actor, skillId) {
  assertCanEdit(actor);
  const skills = plainSkills(actor);
  const index = skills.findIndex(skill => skill.id === skillId);
  if (index < 0) throw new YausRuleError("unknownSkill");
  const skill = skills[index];
  const skillEffects = collectSkillEffectTotals({
    skills: actor.system.skills ?? [],
    features: actor.system.features ?? [],
    equipment: actor.system.equipment ?? []
  });
  const max = Math.min(MAX_SKILL_LEVEL, skillEffects.limits[skill.id] ?? MAX_SKILL_LEVEL);
  if (skill.level > max) {
    throw new YausRuleError("skillLimitExceeded", { max });
  }
  if (skill.level >= max) throw new YausRuleError("skillAtMaximum");

  const phase = currentPhase(actor);
  if (phase === PHASES.CREATION && skill.professional && skill.level === 0) {
    if (professionalCount(skills, skill.id) >= getProfessionalSkillLimit()) {
      throw new YausRuleError("professionalLimit");
    }
  }

  skills[index] = { ...skill, level: skill.level + 1 };
  const update = { "system.skills": skills };
  if (!isNpcActorType(actor.type)) {
    const multiplier = currentMultiplier();
    const cost = skillStepCost(skill.level + 1, {
      phase,
      professional: skill.professional,
      multiplier
    });
    const target = paymentTarget(phase, "skill");
    assertSufficientFunds(actor, target.path, cost);
    Object.assign(
      update,
      paymentUpdate(target.path, availablePayment(actor, target.path) - cost)
    );
  }
  await actor.update(update);
}

/**
 * Decrease a skill by one and refund that level's full cost.
 */
export async function decreaseSkill(actor, skillId) {
  assertCanEdit(actor);
  const skills = plainSkills(actor);
  const index = skills.findIndex(skill => skill.id === skillId);
  if (index < 0) throw new YausRuleError("unknownSkill");
  const skill = skills[index];
  if (skill.level <= 0) throw new YausRuleError("skillAtMinimum");

  skills[index] = { ...skill, level: skill.level - 1 };
  const update = { "system.skills": skills };
  if (!isNpcActorType(actor.type)) {
    const phase = currentPhase(actor);
    const refund = skillStepRefund(skill.level, {
      phase,
      professional: skill.professional,
      multiplier: currentMultiplier()
    });
    const target = paymentTarget(phase, "skill");
    Object.assign(
      update,
      paymentUpdate(target.path, availablePayment(actor, target.path) + refund)
    );
  }
  await actor.update(update);
}

/** Swap two skill positions without changing levels, costs, or effects. */
export async function reorderSkill(actor, skillId, targetId) {
  assertCanEdit(actor);
  const skills = plainSkills(actor);
  const next = swapEntriesById(skills, skillId, targetId);
  if (!next) return false;
  await actor.update({ "system.skills": next });
  return true;
}

/**
 * Add a new skill at level zero. Professional type is allowed; it only counts
 * against the creation cap once it has a positive level.
 */
export async function addSkill(actor, { name, professional = false, description = "", effects = [] } = {}) {
  assertCanEdit(actor);
  const cleanName = ensureSkillName(name);
  const skills = plainSkills(actor);
  const normalizedProfessional = Boolean(professional);
  if (currentPhase(actor) === PHASES.CREATION && normalizedProfessional) {
    // A level-zero skill does not consume the cap yet, but the UI still warns.
  }
  skills.push({
    id: newId("skill"),
    name: cleanName,
    level: 0,
    professional: normalizedProfessional,
    default: false,
    description: String(description ?? ""),
    effects: normalizeEffects(effects)
  });
  await actor.update({ "system.skills": skills });
  return skills.at(-1).id;
}

/**
 * Edit free-form skill data and correctly reprice a professional-type change.
 * Skill level changes must use increaseSkill/decreaseSkill.
 */
export async function updateSkill(actor, skillId, patch = {}) {
  assertCanEdit(actor);
  const skills = plainSkills(actor);
  const index = skills.findIndex(skill => skill.id === skillId);
  if (index < 0) throw new YausRuleError("unknownSkill");
  const skill = skills[index];
  if (skill.default) throw new YausRuleError("defaultSkillLocked");
  const next = {
    ...skill,
    name: patch.name === undefined ? skill.name : ensureSkillName(patch.name),
    description: patch.description === undefined ? skill.description : String(patch.description ?? ""),
    professional: patch.professional === undefined ? skill.professional : Boolean(patch.professional),
    effects: patch.effects === undefined ? skill.effects : normalizeEffects(patch.effects)
  };

  const phase = currentPhase(actor);
  let balanceUpdate = {};
  if (next.professional !== skill.professional && skill.level > 0) {
    if (phase === PHASES.CREATION && next.professional) {
      if (professionalCount(skills, skill.id) >= getProfessionalSkillLimit()) {
        throw new YausRuleError("professionalLimit");
      }
    }
    if (!isNpcActorType(actor.type)) {
      const multiplier = getAdvancementMultiplier();
      const oldCost = skillTotalCost(skill.level, {
        phase,
        professional: skill.professional,
        multiplier
      });
      const newCost = skillTotalCost(skill.level, {
        phase,
        professional: next.professional,
        multiplier
      });
      const difference = newCost - oldCost;
      const target = paymentTarget(phase, "skill");
      if (difference > 0) assertSufficientFunds(actor, target.path, difference);
      balanceUpdate = paymentUpdate(
        target.path,
        availablePayment(actor, target.path) - difference
      );
    }
  }

  skills[index] = next;
  await actor.update({
    "system.skills": skills,
    ...balanceUpdate
  });
}

/**
 * Rename one base skill on a single actor. Only the display name changes, so
 * IDs, levels, effects, and default-skill behavior stay intact.
 */
export async function renameDefaultSkill(actor, skillId, name) {
  assertGM();
  const skills = plainSkills(actor);
  const index = skills.findIndex(skill => skill.id === skillId);
  if (index < 0) throw new YausRuleError("unknownSkill");
  const skill = skills[index];
  if (!skill.default) throw new YausRuleError("notDefaultSkill");
  const cleanName = ensureSkillName(name);
  if (cleanName === skill.name) return false;
  skills[index] = { ...skill, name: cleanName };
  await actor.update({ "system.skills": skills });
  return true;
}

/**
 * Delete a skill and refund its full current-phase value.
 */
export async function deleteSkill(actor, skillId) {
  assertCanEdit(actor);
  const skills = plainSkills(actor);
  const skill = findSkill(actor, skillId);
  if (!skill) throw new YausRuleError("unknownSkill");
  if (skill.default) throw new YausRuleError("defaultSkillLocked");
  const next = skills.filter(entry => entry.id !== skillId);
  const update = { "system.skills": next };
  if (!isNpcActorType(actor.type)) {
    const phase = currentPhase(actor);
    const refund = skillRemovalRefund(skill.level, {
      phase,
      professional: skill.professional,
      multiplier: currentMultiplier()
    });
    const target = paymentTarget(phase, "skill");
    Object.assign(
      update,
      paymentUpdate(target.path, availablePayment(actor, target.path) + refund)
    );
  }
  await actor.update(update);
}

/**
 * Confirm character creation if every normal creation constraint is met.
 */
export async function confirmCreation(actor) {
  assertCanEdit(actor);
  if (currentPhase(actor) !== PHASES.CREATION) throw new YausRuleError("alreadyConfirmed");

  const parameterPoints = Number(actor.system.creation.parameterPoints);
  const skillPoints = Number(actor.system.creation.skillPoints);
  if (parameterPoints !== 0 || skillPoints !== 0) {
    throw new YausRuleError("unspentCreationPoints", {
      parameterPoints,
      skillPoints
    });
  }

  const definitions = getParameterDefinitions();
  for (const definition of definitions) {
    const value = readParameterValue(actor.system.parameters, definition);
    const min = parameterMinimum(definition);
    const max = parameterMaximum(definition, BASE_PARAMETER_MAX);
    if (value < min || value > max) {
      throw new YausRuleError("creationOutOfRange", {
        parameter: definition.label || definition.id
      });
    }
  }

  const skills = plainSkills(actor);
  if (skills.some(skill => skill.level < 0 || skill.level > MAX_SKILL_LEVEL)) {
    throw new YausRuleError("creationSkillOutOfRange");
  }
  const skillEffects = collectSkillEffectTotals({
    skills: actor.system.skills ?? [],
    features: actor.system.features ?? [],
    equipment: actor.system.equipment ?? []
  });
  for (const skill of skills) {
    const limit = skillEffects.limits[skill.id];
    if (limit !== undefined && skill.level > limit) {
      throw new YausRuleError("skillLimitExceeded", { max: limit });
    }
  }
  if (professionalCount(skills) > getProfessionalSkillLimit()) {
    throw new YausRuleError("professionalLimit");
  }

  await actor.update({
    "system.creation.phase": PHASES.ADVANCEMENT,
    "system.creation.confirmation": {
      time: Date.now(),
      userId: game.user.id,
      actorId: actor.id
    }
  });
}

/**
 * GM direct editor. It bypasses point costs and normal limits by design.
 */
export async function gmEditActor(actor, data) {
  assertGM();
  const definitions = getParameterDefinitions();
  const currentParameters = plainParameters(actor);
  const parameters = {};
  for (const definition of definitions) {
    const raw = data.parameters?.[definition.id] ?? currentParameters[definition.id] ?? parameterMinimum(definition);
    parameters[definition.id] = numericInteger(raw, definition.id);
  }

  const skills = plainSkills(actor);
  for (const skill of skills) {
    if (data.skills?.[skill.id] !== undefined) {
      skill.level = numericInteger(data.skills[skill.id], skill.name || skill.id);
    }
  }

  const experience = numericInteger(data.experience ?? actor.system.experience, "experience");
  const parameterPoints = numericInteger(
    data.parameterPoints ?? actor.system.creation.parameterPoints,
    "parameterPoints"
  );
  const skillPoints = numericInteger(
    data.skillPoints ?? actor.system.creation.skillPoints,
    "skillPoints"
  );
  const phase = data.phase === PHASES.ADVANCEMENT ? PHASES.ADVANCEMENT : PHASES.CREATION;

  await actor.update({
    "system.parameters": parameters,
    "system.skills": skills,
    "system.experience": experience,
    "system.creation.parameterPoints": parameterPoints,
    "system.creation.skillPoints": skillPoints,
    "system.creation.phase": phase,
    "system.creation.confirmation": phase === PHASES.ADVANCEMENT
      ? (actor.system.creation.confirmation ?? {
        time: Date.now(),
        userId: game.user.id,
        actorId: actor.id
      })
      : null
  });
}

export async function applyNpcRandomization(actor, preset, values, { boss = false } = {}) {
  assertCanEdit(actor);
  if (!isNpcActorType(actor.type)) throw new YausRuleError("notNpc");
  const parameters = plainParameters(actor);
  for (const [id, value] of Object.entries(values)) parameters[id] = value;
  await actor.update({
    "system.parameters": parameters,
    "system.npc.randomPreset": preset,
    "system.npc.boss": Boolean(boss)
  });
}
