import { RANGE_BAND_IDS, SYSTEM_ID } from "../config.mjs";
import { resolveRoll, attackHitsTarget } from "../rules/dice.mjs";
import { YausRuleError } from "../rules/errors.mjs";
import {
  collectAttackEffects,
  collectEffectTotals,
  collectSkillEffectTotals,
  effectiveSkillLevel,
  filterAttackEffects,
  resolveHitEffectDeltas
} from "../rules/effects.mjs";
import { readParameterValue } from "../rules/parameters.mjs";
import {
  getCritExp,
  getCritExpCooldownMinutes,
  getCritFailExp,
  getFistsDamageFormula,
  getParameterDefinitions,
  resolveFistsDamageFormula
} from "../settings.mjs";
import {
  actorFatePenalty,
  actorInjuryThreshold,
  actorStressState
} from "../helpers/actor-conditions.mjs";
import { parameterAbbreviation, parameterLabel } from "../helpers/parameters.mjs";
import {
  getWildcardTokenImages,
  resolveDisplayTokenImage
} from "../helpers/token-wildcard.mjs";
import {
  isRangeDisabled,
  rangeBandLabel,
  rangeModifierFor
} from "../helpers/range.mjs";
import { assertCanEdit } from "./actor-state.mjs";
import { animateDiceSoNiceRolls, orderDiceSoNiceRolls } from "./dice-so-nice.mjs";
import { spendActorResource } from "./resources.mjs";

function signed(value) {
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${Math.abs(value)}`;
  return "+0";
}

function escape(value) {
  return foundry.utils.escapeHTML(String(value ?? ""));
}

function activeDice(roll) {
  return roll.dice.flatMap(term => {
    return term.results.filter(result => result.active).map(result => result.result);
  });
}

async function rollDice() {
  const roll = new Roll("2d6");
  await roll.evaluate();
  const rawDice = activeDice(roll);
  if (rawDice.length !== 2) throw new YausRuleError("invalidDiceCount");
  return { roll, rawDice };
}

/** Keep only the re-rolled die visible when Dice So Nice animates it. */
function hideUnusedRerollDice(roll, dice) {
  if (dice !== "first" && dice !== "second") return;
  const keepIndex = dice === "first" ? 0 : 1;
  const results = (roll?.dice ?? []).flatMap(term => term.results ?? []);
  results.forEach((result, index) => {
    result.hidden = index !== keepIndex;
  });
}

function effectTotalsFor(actor) {
  return collectEffectTotals({
    skills: actor.system.skills ?? [],
    features: actor.system.features ?? [],
    equipment: actor.system.equipment ?? []
  });
}

function rollPenalties(actor) {
  const stress = actorStressState(actor);
  return {
    fatePenalty: actorFatePenalty(actor),
    stressPenalty: stress.warning.level === "none" ? 0 : stress.warning.penalty,
    stressWarning: stress.warning,
    effectModifier: Number(effectTotalsFor(actor).stats.rollResult ?? 0)
  };
}

function rerollText(reroll) {
  const resourceName = reroll?.resourceName ?? "";
  const amount = Number(reroll?.amount ?? 1);
  const base = amount > 1
    ? game.i18n.format("YAUS.Chat.RerolledWithAmount", { resource: resourceName, amount })
    : game.i18n.format("YAUS.Chat.RerolledWith", { resource: resourceName });
  const newDice = Array.isArray(reroll?.newDice) ? reroll.newDice : [];
  if (!newDice.length) return base;
  return `${base}, ${game.i18n.format("YAUS.Chat.NewRoll", {
    dice: newDice.join(", ")
  })}`;
}

function buildCardContext({
  actor,
  definition,
  skill,
  resolved,
  modifier,
  fatePenalty,
  stressPenalty,
  effectModifier,
  range,
  distanceBand,
  rangeModifier,
  damage,
  attackTargets,
  targetSummary,
  resource,
  isAttack,
  attackName,
  meleeWarning,
  rangeDisabledWarning = false,
  critExp,
  rerolls,
  tokenImages = []
}) {
  const label = parameterLabel(definition);
  const abbreviation = parameterAbbreviation(definition);
  const outcomeKey = `YAUS.Outcomes.${resolved.outcome}`;
  const outcomeLabel = game.i18n.localize(outcomeKey);
  const injuryWarnings = attackTargets
    .filter(target => target.injury)
    .map(target => ({
      name: target.name,
      actorUuid: target.actorUuid ?? "",
      text: game.i18n.format("YAUS.Chat.Injury", { name: target.name })
    }));
  const rerollRows = (rerolls ?? []).map(reroll => ({
    ...reroll,
    text: rerollText(reroll)
  }));
  const critExpInfo = critExp?.amount > 0
    ? {
      amount: critExp.amount,
      text: game.i18n.format("YAUS.Chat.CritExp", { amount: critExp.amount })
    }
    : null;

  return {
    actor: {
      name: actor.name,
      img: actor.img,
      tokenImg: resolveDisplayTokenImage(actor, tokenImages)
    },
    skill: skill
      ? { name: skill.name, level: skill.level, professional: skill.professional }
      : null,
    parameter: {
      id: definition.id,
      label,
      abbreviation,
      value: resolved.parameterValue
    },
    rawDice: resolved.rawDice,
    mappedDice: resolved.mappedDice,
    rawDiceText: resolved.rawDice.join(", "),
    mappedDiceText: resolved.mappedDice.join(" + "),
    modifier,
    modifierText: signed(modifier),
    fatePenalty,
    fatePenaltyText: signed(fatePenalty),
    hasFatePenalty: fatePenalty !== 0,
    stressPenalty,
    stressPenaltyText: signed(-stressPenalty),
    hasStressPenalty: stressPenalty !== 0,
    effectModifier,
    effectModifierText: signed(effectModifier),
    hasEffectModifier: effectModifier !== 0,
    total: resolved.total,
    difficulty: resolved.difficulty,
    hasDifficulty: resolved.difficulty !== null,
    damage,
    hasDamage: Boolean(damage),
    resource,
    hasResource: Boolean(resource),
    range: distanceBand
      ? {
        id: distanceBand,
        label: rangeBandLabel(distanceBand),
        modifier: rangeModifier
      }
      : null,
    hasRange: Boolean(distanceBand),
    rangeModifierText: signed(rangeModifier),
    isAttack: Boolean(isAttack),
    attackName: isAttack ? String(attackName ?? "").trim() : "",
    meleeWarning: Boolean(meleeWarning),
    rangeDisabledWarning: Boolean(rangeDisabledWarning),
    attackTargets,
    hasAttackTargets: attackTargets.length > 0,
    injuryWarnings,
    hasInjuryWarnings: injuryWarnings.length > 0,
    targets: targetSummary,
    hasTargets: targetSummary.length > 0,
    outcome: resolved.outcome,
    outcomeLabel,
    critical: resolved.criticalSuccess || resolved.criticalFailure,
    critExp: critExpInfo,
    hasCritExp: Boolean(critExpInfo),
    critExpSuppressed: Boolean(critExp?.suppressed),
    rerolls: rerollRows,
    hasRerolls: rerollRows.length > 0,
    labels: {
      title: game.i18n.localize("YAUS.Chat.Title"),
      skill: game.i18n.localize("YAUS.Chat.Skill"),
      parameter: game.i18n.localize("YAUS.Chat.Parameter"),
      modifier: game.i18n.localize("YAUS.Chat.Modifier"),
      fatePenalty: game.i18n.localize("YAUS.Chat.FatePenalty"),
      stressPenalty: game.i18n.localize("YAUS.Chat.StressPenalty"),
      rollEffect: game.i18n.localize("YAUS.Chat.RollEffect"),
      total: game.i18n.localize("YAUS.Chat.Total"),
      difficulty: game.i18n.localize("YAUS.Chat.Difficulty"),
      rawDice: game.i18n.localize("YAUS.Chat.RawDice"),
      mappedDice: game.i18n.localize("YAUS.Chat.MappedDice"),
      damage: game.i18n.localize("YAUS.Chat.Damage"),
      resource: game.i18n.localize("YAUS.Chat.Resource"),
      resourceRemaining: game.i18n.localize("YAUS.Chat.ResourceRemaining"),
      range: game.i18n.localize("YAUS.Roll.Range"),
      rangeModifier: game.i18n.localize("YAUS.Roll.RangeModifier"),
      rangeDisabled: game.i18n.localize("YAUS.Roll.RangeDisabled"),
      notInCqbWarning: game.i18n.localize("YAUS.Roll.NotInCqbWarning"),
      targets: targetSummary.length === 1
        ? game.i18n.localize("YAUS.Chat.Target")
        : game.i18n.localize("YAUS.Roll.Targets"),
      defense: game.i18n.localize("YAUS.Roll.Defense"),
      hit: game.i18n.localize("YAUS.Equipped.Hit"),
      miss: game.i18n.localize("YAUS.Equipped.Miss"),
      outcome: game.i18n.localize("YAUS.Chat.Outcome"),
      noSkill: game.i18n.localize("YAUS.Roll.NoSkill"),
      injury: game.i18n.localize("YAUS.Chat.Injury"),
      reroll: game.i18n.localize("YAUS.Reroll.Button")
    }
  };
}

async function renderRollCard(context) {
  return foundry.applications.handlebars.renderTemplate(
    `systems/${SYSTEM_ID}/templates/chat/roll-card.hbs`,
    context
  );
}

export function critType(outcome) {
  if (outcome === "criticalSuccess") return "crit";
  if (outcome === "criticalFailure") return "critFail";
  return null;
}

/** True when the same critical type is still inside its EXP cooldown. */
export function critExpCooldownActive(flags, type, {
  now = Date.now(),
  cooldownMs = 0
} = {}) {
  const last = Number(flags?.[type] ?? 0);
  return cooldownMs > 0 && last > 0 && now - last < cooldownMs;
}

/**
 * Clear the cooldown entry created by a refunded critical award. A different
 * critical type keeps its own cooldown, and a newer same-type timestamp is not
 * removed by an older award.
 */
export function clearCritExpCooldown(flags, award) {
  const next = { ...(flags ?? {}) };
  const type = award?.type;
  if (!type) return next;
  const current = Number(next[type] ?? 0);
  const awardedAt = Number(award?.at ?? 0);
  if (!awardedAt || current === awardedAt) delete next[type];
  return next;
}

async function awardCritExp(actor, resolved) {
  const type = critType(resolved.outcome);
  if (!type) return null;
  const amount = type === "crit" ? getCritExp() : getCritFailExp();
  if (amount <= 0) return null;
  const now = Date.now();
  const cooldown = getCritExpCooldownMinutes() * 60 * 1000;
  const flags = actor.flags?.[SYSTEM_ID]?.critExp ?? {};
  if (critExpCooldownActive(flags, type, { now, cooldownMs: cooldown })) {
    return { type, amount: 0, suppressed: true };
  }
  const experience = Math.max(0, Number(actor.system.experience ?? 0) + amount);
  await actor.update({
    "system.experience": experience,
    [`flags.${SYSTEM_ID}.critExp`]: { ...flags, [type]: now }
  });
  return { type, amount, suppressed: false, at: now };
}

async function refundCritExp(actor, award) {
  const amount = Math.max(0, Number(award?.amount ?? 0));
  if (!amount) return;
  const current = Math.max(0, Number(actor.system.experience ?? 0));
  if (current < amount) {
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="yaus chat-card system-warning">
          <header class="system-warning-header">${game.i18n.localize("YAUS.Chat.System")}</header>
          <p>${game.i18n.format("YAUS.Chat.CritExpRefundFailed", {
            amount,
            actor: escape(actor.name)
          })}</p>
        </div>
      `,
      style: CONST.CHAT_MESSAGE_STYLES.IC
    });
    return;
  }
  const flags = actor.flags?.[SYSTEM_ID]?.critExp ?? {};
  await actor.update({
    "system.experience": current - amount,
    [`flags.${SYSTEM_ID}.critExp`]: clearCritExpCooldown(flags, award)
  });
}

function buildTargetSummary(targets) {
  return (targets ?? []).map(target => ({
    name: target.name,
    img: target.img ?? "",
    defense: target.defense
  }));
}

function attackEffectsFor(actor, category, attackKind) {
  if (!actor) return [];
  const effects = collectAttackEffects({
    skills: actor.system?.skills ?? [],
    features: actor.system?.features ?? [],
    equipment: actor.system?.equipment ?? []
  });
  return filterAttackEffects(effects, category, attackKind);
}

async function applyActorResourceDelta(actor, { hp = 0, stress = 0 } = {}) {
  if (!actor || (hp === 0 && stress === 0)) return false;
  const update = {};
  const apply = (key, delta, max, capPositive = false) => {
    if (delta === 0) return;
    const resourcePath = `system.resources.${key}.value`;
    const resource = actor.system?.resources?.[key];
    if (!resource) return;
    const current = Math.max(0, Math.trunc(Number(resource.value) || 0));
    const limit = max === null || max === undefined
      ? null
      : Math.max(0, Math.trunc(Number(max) || 0));
    let next = current + delta;
    if (delta < 0) {
      next = Math.max(0, next);
    } else if (capPositive && limit !== null) {
      next = Math.max(current, Math.min(limit, next));
    }
    if (next !== current) update[resourcePath] = next;
  };
  const healthMax = actor.system?.derived?.healthMax
    ?? actor.system?.resources?.health?.max
    ?? null;
  const stressMax = actor.system?.derived?.stressMax
    ?? actor.system?.resources?.stress?.max
    ?? null;
  apply("health", hp, healthMax, true);
  apply("stress", stress, stressMax);
  if (!Object.keys(update).length) return false;
  try {
    await actor.update(update);
    return true;
  } catch {
    return false;
  }
}

async function buildAttackTargets(targets, damage, resolved, {
  attacker = null,
  attackKind = "ranged"
} = {}) {
  const attackTargets = [];
  const attackerEffects = attackEffectsFor(attacker, "onHit", attackKind);
  for (const target of targets ?? []) {
    const defense = Number(target.defense);
    if (!Number.isFinite(defense)) continue;
    const hit = attackHitsTarget(resolved.total, defense, resolved);
    let damageApplied = false;
    let injury = false;
    let injuryThreshold = null;
    let damageAmount = null;
    if (hit) {
      const defenderEffects = attackEffectsFor(target.actor, "onBeingHit", attackKind);
      const deltas = resolveHitEffectDeltas({
        attackerEffects,
        defenderEffects,
        damage: Number(damage?.total ?? 0)
      });
      damageAmount = deltas.damage;
      const {
        targetHpDelta,
        targetStressDelta,
        attackerHpDelta,
        attackerStressDelta
      } = deltas;

      if (target.actor && (targetHpDelta !== 0 || targetStressDelta !== 0)) {
        damageApplied = await applyActorResourceDelta(target.actor, {
          hp: targetHpDelta,
          stress: targetStressDelta
        });
        injuryThreshold = actorInjuryThreshold(target.actor);
        injury = damageApplied && targetHpDelta < 0
          && Math.abs(targetHpDelta) >= injuryThreshold;
      }
      if (attacker && (attackerHpDelta !== 0 || attackerStressDelta !== 0)) {
        await applyActorResourceDelta(attacker, {
          hp: attackerHpDelta,
          stress: attackerStressDelta
        });
      }
    }
    attackTargets.push({
      name: target.name,
      img: target.img ?? "",
      actorUuid: target.actor?.uuid ?? "",
      defense,
      range: target.range ?? null,
      rangeLabel: target.rangeLabel ?? "",
      hit,
      result: hit ? "hit" : "miss",
      resultLabel: game.i18n.localize(hit ? "YAUS.Equipped.Hit" : "YAUS.Equipped.Miss"),
      damage: hit && (damage || damageAmount > 0) ? damageAmount : null,
      damageApplied,
      injury,
      injuryThreshold
    });
  }
  return attackTargets;
}

/**
 * Execute a YAUS roll, render a custom card, and publish it as a chat message.
 */
export async function executeRoll(actor, {
  parameterId,
  skillId = null,
  modifier = 0,
  difficulty = null,
  damageFormula = "",
  damageMode = "",
  isAttack = false,
  targets = [],
  resourceId = null,
  resourceCost = 0,
  distance = null,
  range = null,
  meleeWarning = false,
  melee = false,
  attackName = ""
} = {}) {
  assertCanEdit(actor);

  const definitions = getParameterDefinitions();
  const definition = definitions.find(entry => entry.id === parameterId);
  if (!definition) throw new YausRuleError("unknownParameter");

  const resources = actor.system.toObject().customResources ?? [];
  const resourceIndex = resourceId
    ? resources.findIndex(entry => entry.id === resourceId)
    : -1;
  let resourceEntry = null;
  let spentResource = null;
  if (resourceId) {
    if (resourceIndex < 0) throw new YausRuleError("invalidResource");
    resourceEntry = resources[resourceIndex];
    const cost = Number(resourceCost);
    if (!Number.isInteger(cost) || cost < 1) throw new YausRuleError("invalidResourceAmount");
    const available = Math.max(0, Number(resourceEntry.value) || 0);
    if (available < cost) {
      throw new YausRuleError("insufficientResource", {
        resource: resourceEntry.name,
        cost,
        available
      });
    }
    spentResource = { cost, available };
  }

  const parameters = actor.system.toObject().parameters;
  const parameterValue = Number(
    actor.system.parameterValues?.[definition.id]
    ?? readParameterValue(parameters, definition)
  );
  const skill = skillId
    ? (actor.system.skills ?? []).find(entry => entry.id === skillId) ?? null
    : null;
  if (skillId && !skill) throw new YausRuleError("unknownSkill");

  const skillEffects = collectSkillEffectTotals({
    skills: actor.system.skills ?? [],
    features: actor.system.features ?? [],
    equipment: actor.system.equipment ?? []
  });
  const skillLevel = skill ? effectiveSkillLevel(skill, skillEffects) : 0;
  const skillForRoll = skill ? { ...skill, level: skillLevel } : null;
  const numericModifier = Number(modifier ?? 0);
  if (!Number.isInteger(numericModifier)) throw new YausRuleError("invalidModifier");

  const distanceBand = distance ? String(distance) : null;
  if (distanceBand && !RANGE_BAND_IDS.includes(distanceBand)) {
    throw new YausRuleError("invalidRange");
  }
  const rangeDisabledWarning = Boolean(distanceBand && isRangeDisabled(range, distanceBand));
  const rangeModifier = rangeModifierFor(range, distanceBand);
  const penalties = rollPenalties(actor);
  const totalModifier = numericModifier
    + penalties.fatePenalty
    - penalties.stressPenalty
    + penalties.effectModifier;

  const { roll, rawDice } = await rollDice();
  const resolved = resolveRoll({
    rawDice,
    parameterValue,
    skillLevel,
    modifier: totalModifier,
    rangeModifier,
    difficulty: isAttack ? null : difficulty
  });

  let resource = null;
  if (resourceEntry && spentResource) {
    const remaining = spentResource.available - spentResource.cost;
    resources[resourceIndex] = { ...resourceEntry, value: remaining };
    await actor.update({ "system.customResources": resources });
    resource = {
      id: resourceEntry.id,
      name: resourceEntry.name,
      cost: spentResource.cost,
      remaining
    };
  }

  let damage = null;
  let damageRoll = null;
  if (damageMode === "fists") {
    const formula = resolveFistsDamageFormula(
      getFistsDamageFormula(),
      parameterValue,
      skillLevel
    ).trim();
    if (formula && Roll.validate(formula)) {
      damageRoll = new Roll(formula);
      await damageRoll.evaluate();
      damage = { formula, total: damageRoll.total };
    }
  } else if (String(damageFormula ?? "").trim()) {
    const formula = String(damageFormula).trim();
    if (Roll.validate(formula)) {
      damageRoll = new Roll(formula);
      await damageRoll.evaluate();
      damage = { formula, total: damageRoll.total };
    }
  }

  // Dice So Nice intercepts messages with rolls and keeps the card hidden
  // until every ordered group has landed. Roll the check/attack dice first,
  // then the damage dice.
  orderDiceSoNiceRolls([roll, damageRoll]);

  const attackTargets = isAttack
    ? await buildAttackTargets(targets, damage, resolved, {
      attacker: actor,
      attackKind: melee ? "melee" : "ranged"
    })
    : [];
  const targetSummary = isAttack
    ? buildTargetSummary(attackTargets)
    : buildTargetSummary(targets);
  const critExp = await awardCritExp(actor, resolved);
  const rerolls = [];
  const tokenImages = await getWildcardTokenImages(actor);

  const context = buildCardContext({
    actor,
    definition,
    skill: skillForRoll,
    resolved,
    modifier: numericModifier,
    fatePenalty: penalties.fatePenalty,
    stressPenalty: penalties.stressPenalty,
    effectModifier: penalties.effectModifier,
    range,
    distanceBand,
    rangeModifier,
    damage,
    attackTargets,
    targetSummary,
    resource,
    isAttack,
    attackName,
    meleeWarning,
    rangeDisabledWarning,
    critExp,
    rerolls,
    tokenImages
  });
  const content = await renderRollCard(context);

  const message = await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content,
    style: CONST.CHAT_MESSAGE_STYLES.IC,
    rolls: damageRoll ? [roll, damageRoll] : [roll],
    flags: {
      [SYSTEM_ID]: {
        roll: {
          actorId: actor.id,
          actorUuid: actor.uuid,
          parameterId: definition.id,
          parameterValue,
          parameterLabel: parameterLabel(definition),
          parameterAbbreviation: parameterAbbreviation(definition),
          skill: skillForRoll ? {
            id: skillForRoll.id,
            name: skillForRoll.name,
            level: skillForRoll.level,
            baseLevel: skill.level,
            professional: Boolean(skillForRoll.professional)
          } : null,
          modifier: numericModifier,
          fatePenalty: penalties.fatePenalty,
          stressPenalty: penalties.stressPenalty,
          effectModifier: penalties.effectModifier,
          difficulty: resolved.difficulty,
          rawDice: resolved.rawDice,
          mappedDice: resolved.mappedDice,
          diceTotal: resolved.diceTotal,
          total: resolved.total,
          criticalSuccess: resolved.criticalSuccess,
          criticalFailure: resolved.criticalFailure,
          outcome: resolved.outcome,
          resource: resource ? { ...resource } : null,
          range: distanceBand ? {
            id: distanceBand,
            label: rangeBandLabel(distanceBand),
            modifier: rangeModifier
          } : null,
          meleeWarning: Boolean(meleeWarning),
          rangeDisabled: rangeDisabledWarning,
          damage: damage ? { ...damage } : null,
          isAttack: Boolean(isAttack),
          attackName: isAttack ? String(attackName ?? "").trim() : "",
          targets: attackTargets.map(target => ({ ...target })),
          targetSummary: targetSummary.map(target => ({ ...target })),
          critExp: critExp ? { ...critExp } : null,
          rerolls: [],
          rolledAt: Date.now()
        }
      }
    }
  });

  return { resolved, message, roll };
}

/**
 * Re-roll one or both dice of an existing roll card.
 */
export async function rerollRollMessage(message, actor, {
  resourceId = "fate",
  amount = 1,
  dice = "both",
  rerollDamage = false
} = {}) {
  const flags = message.flags?.[SYSTEM_ID]?.roll;
  if (!flags) throw new YausRuleError("unknownRoll");
  if (!actor || (!actor.isOwner && !game.user.isGM)) throw new YausRuleError("noPermission");
  const definition = getParameterDefinitions().find(entry => entry.id === flags.parameterId);
  if (!definition) throw new YausRuleError("unknownParameter");

  // Penalties are based on the state before spending the re-roll resource,
  // so the first re-roll does not suffer a Fate penalty caused by its own cost.
  const penalties = rollPenalties(actor);
  const spent = await spendActorResource(actor, resourceId, amount);
  if (flags.critExp?.amount) await refundCritExp(actor, flags.critExp);

  const { roll: rerolledRoll, rawDice: rolledDice } = await rollDice();
  const previous = Array.isArray(flags.rawDice) ? flags.rawDice : [1, 1];
  const rawDice = dice === "first"
    ? [rolledDice[0], previous[1]]
    : dice === "second"
      ? [previous[0], rolledDice[1]]
      : rolledDice;

  const modifier = Number(flags.modifier ?? 0);
  const rangeModifier = Number(flags.range?.modifier ?? 0);
  const totalModifier = modifier
    + penalties.fatePenalty
    - penalties.stressPenalty
    + penalties.effectModifier;
  const resolved = resolveRoll({
    rawDice,
    parameterValue: Number(flags.parameterValue ?? 0),
    skillLevel: Number(flags.skill?.level ?? 0),
    modifier: totalModifier,
    rangeModifier,
    difficulty: flags.difficulty ?? null
  });

  let damage = flags.damage ? { ...flags.damage } : null;
  let damageRoll = null;
  if (rerollDamage && damage?.formula && Roll.validate(damage.formula)) {
    damageRoll = new Roll(damage.formula);
    await damageRoll.evaluate();
    damage = { formula: damage.formula, total: damageRoll.total };
  }

  // A re-roll does not add a roll to the message, so Dice So Nice cannot
  // intercept it. Animate the new dice explicitly and only update the card
  // once they have landed.
  hideUnusedRerollDice(rerolledRoll, dice);
  await animateDiceSoNiceRolls([rerolledRoll, damageRoll], {
    user: message.author ?? game.user,
    whisper: message.whisper,
    blind: Boolean(message.blind),
    messageId: message.id,
    speaker: message.speaker ?? null
  });

  const critExp = await awardCritExp(actor, resolved);
  const damageTotal = damage ? Number(damage.total ?? 0) : null;
  const attackTargets = (flags.targets ?? []).map(target => {
    const defense = Number(target.defense);
    const hit = Number.isFinite(defense)
      ? attackHitsTarget(resolved.total, defense, resolved)
      : Boolean(target.hit);
    return {
      ...target,
      hit,
      result: hit ? "hit" : "miss",
      resultLabel: game.i18n.localize(hit ? "YAUS.Equipped.Hit" : "YAUS.Equipped.Miss"),
      damage: hit && damageTotal !== null ? damageTotal : null
    };
  });
  const newDice = dice === "first"
    ? [rawDice[0]]
    : dice === "second"
      ? [rawDice[1]]
      : [rawDice[0], rawDice[1]];
  const rerolls = [
    ...(flags.rerolls ?? []),
    {
      resourceId: spent.id,
      resourceName: spent.name,
      amount: spent.amount,
      dice,
      newDice,
      at: Date.now()
    }
  ];
  const tokenImages = await getWildcardTokenImages(actor);

  const context = buildCardContext({
    actor,
    definition,
    skill: flags.skill,
    resolved,
    modifier,
    fatePenalty: penalties.fatePenalty,
    stressPenalty: penalties.stressPenalty,
    effectModifier: penalties.effectModifier,
    range: null,
    distanceBand: flags.range?.id ?? null,
    rangeModifier,
    damage,
    attackTargets,
    targetSummary: flags.targetSummary ?? [],
    resource: flags.resource,
    isAttack: Boolean(flags.isAttack),
    attackName: flags.attackName ?? "",
    meleeWarning: Boolean(flags.meleeWarning),
    rangeDisabledWarning: Boolean(flags.rangeDisabled),
    critExp,
    rerolls,
    tokenImages
  });
  const content = await renderRollCard(context);

  const nextFlags = {
    ...flags,
    rawDice: resolved.rawDice,
    mappedDice: resolved.mappedDice,
    diceTotal: resolved.diceTotal,
    total: resolved.total,
    criticalSuccess: resolved.criticalSuccess,
    criticalFailure: resolved.criticalFailure,
    outcome: resolved.outcome,
    fatePenalty: penalties.fatePenalty,
    stressPenalty: penalties.stressPenalty,
    effectModifier: penalties.effectModifier,
    damage: damage ? { ...damage } : null,
    targets: attackTargets,
    critExp: critExp ? { ...critExp } : null,
    rerolls,
    rerolledAt: Date.now()
  };

  await message.update({
    content,
    flags: {
      [SYSTEM_ID]: {
        roll: nextFlags
      }
    }
  });
  return { resolved, spent };
}
