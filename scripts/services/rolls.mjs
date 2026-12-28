import { actorChatData } from "../helpers/chat.mjs";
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
import { damagePreview } from "../helpers/roll-formula.mjs";
import { normalizeDiceFormula } from "../helpers/damage.mjs";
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
  actorInjuryCheck,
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
import { resourceMaxValue } from "../helpers/resources.mjs";
import {
  baseAttackTotal,
  groupAttackTargets,
  mergeAppliedChange,
  revertedValue,
  targetAttackTotal
} from "../helpers/roll-application.mjs";
import {
  criticalAttackEffects,
  criticalDamageMultiplier,
  criticalExtraFormula,
  normalizeCriticalConfig
} from "../helpers/critical.mjs";
import { assertCanEdit } from "./actor-state.mjs";
import {
  DICE_SO_NICE_MODULE_ID,
  animateDiceSoNiceRolls,
  getDiceSoNiceApi,
  orderDiceSoNiceRolls,
  waitForDiceSoNiceMessage,
  waitForDiceViewers
} from "./dice-so-nice.mjs";
import { actorResourceOptions, spendActorResource } from "./resources.mjs";
import {
  normalizeTimeChange,
  shouldApplyTimeChange
} from "../helpers/phase-clock.mjs";
import {
  normalizeTimePoint,
  revertedReplenishment
} from "../helpers/time-replenish.mjs";
import {
  applyRollTimeChange,
  revertTimeReplenishment,
  timeChangeText
} from "./phase-clock.mjs";

function signed(value) {
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${Math.abs(value)}`;
  return "+0";
}

function warnTimeReplenishmentFailure(change) {
  if (change?.replenished !== false) return;
  ui.notifications?.warn(
    game.i18n.localize("YAUS.Errors.timeReplenishWaitFailed")
  );
}

const activeMessageOperations = new Set();

function beginMessageOperation(message) {
  const key = message?.id ?? message;
  if (!key) throw new YausRuleError("unknownRoll");
  if (activeMessageOperations.has(key)) throw new YausRuleError("messageBusy");
  activeMessageOperations.add(key);
}

function endMessageOperation(message) {
  const key = message?.id ?? message;
  if (key) activeMessageOperations.delete(key);
}

function assertMessageIdle(message) {
  const status = message.flags?.[SYSTEM_ID]?.roll?.rerollState?.status;
  if (status === "failed" || status === "rolling") {
    throw new YausRuleError("rerollBlocked");
  }
  if (status === "applying") throw new YausRuleError("messageBusy");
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
  timeChange = null,
  pendingDamage = [],
  tokenImages = []
}) {
  const label = parameterLabel(definition);
  const abbreviation = parameterAbbreviation(definition);
  const outcomeKey = `YAUS.Outcomes.${resolved.outcome}`;
  const outcomeLabel = game.i18n.localize(outcomeKey);
  const injuryWarnings = attackTargets
    .filter(target => target.injury || target.injuryCheckDC)
    .map(target => ({
      name: target.name,
      actorUuid: target.actorUuid ?? "",
      text: game.i18n.format(target.injury ? "YAUS.Chat.InjuryAuto" : "YAUS.Chat.InjuryCheck", {
        name: target.name, loss: target.injuryLoss, dc: target.injuryCheckDC
      })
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
  const rangeGroups = groupAttackTargets(attackTargets).map(group => ({
    ...group,
    label: group.label
      ? game.i18n.format("YAUS.Chat.AttackAtRange", { range: group.label })
      : game.i18n.localize("YAUS.Chat.AttackAtRangeUnknown")
  }));
  const rangeKeys = new Set(
    attackTargets.map(target => target.range).filter(Boolean)
  );
  const multiRange = Boolean(isAttack && rangeKeys.size > 1);
  const baseTotal = baseAttackTotal(resolved);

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
    mappedDiceText: resolved.mappedDice.join(" + ") + " = " + resolved.diceTotal,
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
    total: multiRange ? baseTotal : resolved.total,
    totalLabel: multiRange
      ? game.i18n.localize("YAUS.Chat.BaseTotal")
      : game.i18n.localize("YAUS.Chat.Total"),
    baseTotal,
    multiRange,
    hasRangeGroups: rangeGroups.length > 0,
    rangeGroups,
    difficulty: resolved.difficulty,
    hasDifficulty: resolved.difficulty !== null,
    damage: damage ? { ...damage, formula: damagePreview(damage.formula) } : null,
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
    hasRange: Boolean(distanceBand) && !multiRange,
    rangeModifierText: signed(rangeModifier),
    isAttack: Boolean(isAttack),
    attackName: isAttack ? String(attackName ?? "").trim() : "",
    meleeWarning: Boolean(meleeWarning),
    rangeDisabledWarning: Boolean(rangeDisabledWarning),
    attackTargets,
    hasAttackTargets: attackTargets.length > 0,
    pendingDamage,
    hasPendingDamage: pendingDamage.length > 0,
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
    timeChange,
    hasTimeChange: Boolean(timeChange),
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
      perTargetRange: game.i18n.localize("YAUS.Chat.PerTargetRange"),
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
      applyDamage: game.i18n.localize("YAUS.Chat.ApplyDamage"),
      damagePending: game.i18n.localize("YAUS.Chat.DamagePending"),
      reroll: game.i18n.localize("YAUS.Reroll.Button")
    }
  };
}

function normalizeAdditionalDamageFormula(value) {
  const formula = normalizeDiceFormula(value);
  if (!formula) return "";
  if (formula.length > 120 || (typeof Roll !== "undefined" && !Roll.validate(formula))) {
    throw new YausRuleError("invalidDamageFormula");
  }
  return formula;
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

/** Unnamed NPCs are disposable actors and never gain critical EXP. */
export function actorGrantsCritExp(actor) {
  return actor?.type !== "unnamedNpc";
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

/** Replace the stored crit-EXP flag object so a deleted cooldown key is actually removed. */
export function critExpReplacement(flags, award) {
  const next = clearCritExpCooldown(flags, award);
  const replace = globalThis.foundry?.utils?._replace ?? globalThis._replace;
  return typeof replace === "function" ? replace(next) : next;
}

async function awardCritExp(actor, resolved) {
  if (!actorGrantsCritExp(actor)) return null;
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
    throw new YausRuleError("critExpRefundFailed", {
      amount,
      actor: actor.name
    });
  }
  const flags = actor.flags?.[SYSTEM_ID]?.critExp ?? {};
  await actor.update({
    "system.experience": current - amount,
    [`flags.${SYSTEM_ID}.critExp`]: critExpReplacement(flags, award)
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

// Foundry may resolve a formerly synthetic actor UUID to its world actor
// after the token is relinked. Never redirect a recorded hit to that actor.
function matchesActor(actor, uuid) {
  return actor?.documentName === "Actor" && (!uuid || actor.uuid === uuid);
}

async function resolveExactActor(uuid) {
  if (!uuid) return null;
  try {
    const actor = await fromUuid(uuid);
    return matchesActor(actor, uuid) ? actor : null;
  } catch {
    return null;
  }
}

async function assertCanRevertApplicationChanges(changes = []) {
  if (game.user?.isGM) return;
  const uuids = new Set(
    (changes ?? []).map(change => change?.uuid).filter(Boolean)
  );
  for (const uuid of uuids) {
    const actor = await resolveExactActor(uuid);
    if (!actor?.isOwner) throw new YausRuleError("rerollNeedsGm");
  }
}

// Rerolling edits both the original chat message and every actor whose
// previous result must be undone. Pending damage has no actor write yet.
async function assertCanRerollMessage(message, actor) {
  const flags = message?.flags?.[SYSTEM_ID]?.roll;
  if (!flags || game.messages?.has?.(message.id) === false) throw new YausRuleError("unknownRoll");
  if (!actor || (flags.actorUuid && flags.actorUuid !== actor.uuid)) throw new YausRuleError("unknownRoll");
  assertMessageIdle(message);
  // Check synthetic identities before any rollback, Fate cost or chat write,
  // including pending hits which have no application change yet.
  const identities = new Set([
    flags.actorUuid,
    ...(flags.targets ?? []).map(target => target.actorUuid),
    ...(flags.pendingDamage ?? []).map(entry => entry.actorUuid),
    ...(flags.application?.changes ?? []).map(change => change.uuid)
  ]);
  for (const uuid of identities) {
    if (uuid?.includes(".Token.") && !await resolveExactActor(uuid)) {
      throw new YausRuleError("unknownRoll");
    }
  }
  if (game.user.isGM) return;
  const canEdit = message.canUserModify?.(game.user, "update")
    ?? message.isOwner ?? (message.author?.id === game.user.id);
  if (!canEdit || !actor.isOwner) throw new YausRuleError("noPermission");
  await assertCanRevertApplicationChanges(flags.application?.changes);
  assertMessageIdle(message);
}

/** Used by chat rendering and again on submit, when permissions may have changed. */
export async function canRerollMessage(message, actor) {
  try {
    await assertCanRerollMessage(message, actor);
    return true;
  } catch (error) {
    if (error instanceof YausRuleError) return false;
    throw error;
  }
}

// Simultaneous rolls can start or finish in one batch. Serialize only the
// read-modify-write steps for each local actor, never the dice themselves.
const actorWrites = new WeakMap();
async function queueActorWrite(actor, operation) {
  const previous = actorWrites.get(actor) ?? Promise.resolve();
  const write = previous.then(operation, operation);
  actorWrites.set(actor, write);
  try {
    return await write;
  } finally {
    if (actorWrites.get(actor) === write) actorWrites.delete(actor);
  }
}

function applyActorResourceDeltaDetailed(actor, delta, changes) {
  if (!actor) return Promise.resolve({ changed: false });
  return queueActorWrite(actor, () => writeActorResourceDelta(actor, delta, changes));
}

async function writeActorResourceDelta(actor, { hp = 0, stress = 0 } = {}, changes = null) {
  if (hp === 0 && stress === 0) return { changed: false };
  const update = {};
  const applied = [];
  const apply = (kind, delta, max, capPositive = false) => {
    if (delta === 0) return;
    const resourcePath = `system.resources.${kind}.value`;
    const resource = actor.system?.resources?.[kind];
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
    if (next !== current) {
      update[resourcePath] = next;
      applied.push({
        uuid: actor.uuid,
        kind,
        before: current,
        after: next
      });
    }
  };
  const healthMax = actor.system?.derived?.healthMax
    ?? actor.system?.resources?.health?.max
    ?? null;
  const stressMax = actor.system?.derived?.stressMax
    ?? actor.system?.resources?.stress?.max
    ?? null;
  apply("health", hp, healthMax, true);
  apply("stress", stress, stressMax);
  if (!Object.keys(update).length) return { changed: false };
  try {
    await actor.update(update);
    if (changes) {
      for (const change of applied) mergeAppliedChange(changes, change);
    }
    return { changed: true, applied };
  } catch (error) {
    return { changed: false, error };
  }
}

async function applyActorResourceDelta(actor, delta = {}, changes = null) {
  const result = await applyActorResourceDeltaDetailed(actor, delta, changes);
  return result.changed;
}

function canUpdateActor(actor) {
  return Boolean(actor?.isOwner || game.user?.isGM);
}

function pendingDamageEntry(actor, hp, stress) {
  const token = actor?.token ?? null;
  return {
    actorUuid: actor?.uuid ?? "",
    tokenUuid: token?.uuid ?? "",
    sceneId: token?.parent?.id ?? "",
    tokenId: token?.id ?? "",
    name: actor?.name ?? "",
    hp: Number(hp) || 0,
    stress: Number(stress) || 0
  };
}

function collectPendingDamage(attackTargets = []) {
  return attackTargets
    .filter(target => target.damagePending && target.pendingDamage)
    .map(target => ({ ...target.pendingDamage }));
}

async function resolvePendingDamageActor(entry) {
  const actor = await resolveExactActor(entry.actorUuid);
  if (actor) return actor;
  if (entry.tokenUuid) {
    try {
      const token = await fromUuid(entry.tokenUuid);
      if (matchesActor(token?.actor, entry.actorUuid)) return token.actor;
    } catch {
      // Fall through to the scene lookup.
    }
  }
  if (entry.sceneId && entry.tokenId) {
    const token = game.scenes?.get?.(entry.sceneId)?.tokens?.get?.(entry.tokenId);
    if (matchesActor(token?.actor, entry.actorUuid)) return token.actor;
  }
  return null;
}

/** Apply damage and on-hit effects that a player could not apply to an unowned target. */
export async function applyPendingDamage(message) {
  if (!game.user?.isGM) throw new YausRuleError("gmOnly");
  let actorsSettled = false;
  beginMessageOperation(message);
  try {
    const flags = message.flags?.[SYSTEM_ID]?.roll;
    const pending = Array.isArray(flags?.pendingDamage) ? flags.pendingDamage : [];
    if (!pending.length) return { applied: 0, changes: [], pending: [] };
    assertMessageIdle(message);

    await setRerollState(message, { status: "applying", at: Date.now() });

    const changes = [];
    const remaining = [];
    let applied = 0;
    for (const entry of pending) {
      const actor = await resolvePendingDamageActor(entry);
      if (!actor) {
        remaining.push(entry);
        continue;
      }
      const result = await applyActorResourceDeltaDetailed(actor, {
        hp: entry.hp,
        stress: entry.stress
      }, changes);
      if (result.error) {
        remaining.push(entry);
        continue;
      }
      applied += 1;
    }

    // Once actors changed, a failed final chat update must leave the message
    // locked as applying instead of inviting a duplicate application.
    actorsSettled = true;
    const next = foundry.utils.deepClone(flags);
    next.application ??= { changes: [], resourceCost: null };
    if (!Array.isArray(next.application.changes)) next.application.changes = [];
    for (const change of changes) {
      mergeAppliedChange(next.application.changes, change);
    }
    next.pendingDamage = remaining;
    next.rerollState = null;
    await message.update({
      flags: {
        [SYSTEM_ID]: {
          roll: next
        }
      }
    });
    return { applied, changes, pending: remaining };
  } catch (error) {
    if (!actorsSettled
      && message.flags?.[SYSTEM_ID]?.roll?.rerollState?.status === "applying") {
      try {
        await setRerollState(message, {
          status: "failed",
          at: Date.now(),
          error: error?.message ?? String(error)
        });
      } catch {
        // Keep the applying marker if even the failure marker cannot be written.
      }
    }
    if (error instanceof YausRuleError) throw error;
    throw new YausRuleError("damageApplyFailed", {
      error: error?.message ?? String(error)
    });
  } finally {
    endMessageOperation(message);
  }
}

/** Spend one custom resource and record the actual value change. */
async function spendCustomResourceForRoll(actor, resourceId, cost, changes = null, {
  strict = true
} = {}) {
  const resources = actor.system.toObject().customResources ?? [];
  const index = resources.findIndex(entry => entry.id === resourceId);
  if (index < 0) {
    if (strict) throw new YausRuleError("invalidResource");
    return null;
  }
  const resource = resources[index];
  const amount = Number(cost);
  if (!Number.isInteger(amount) || amount < 1) {
    if (strict) throw new YausRuleError("invalidResourceAmount");
    return null;
  }
  const before = Math.max(0, Number(resource.value) || 0);
  if (before < amount) {
    if (strict) {
      throw new YausRuleError("insufficientResource", {
        resource: resource.name,
        cost: amount,
        available: before
      });
    }
    return null;
  }
  const after = before - amount;
  resources[index] = { ...resource, value: after };
  await actor.update({ "system.customResources": resources });
  if (changes) {
    mergeAppliedChange(changes, {
      uuid: actor.uuid,
      kind: "custom",
      resourceId,
      before,
      after
    });
  }
  return {
    id: resource.id,
    name: resource.name,
    cost: amount,
    remaining: after
  };
}

async function hydrateTargetActors(targets = []) {
  const hydrated = [];
  for (const target of targets ?? []) {
    const uuid = target.actorUuid || target.actor?.uuid;
    if (!uuid || (!target.actor?.token && matchesActor(target.actor, uuid))) {
      hydrated.push(target);
      continue;
    }
    const actor = await resolveExactActor(uuid);
    hydrated.push({ ...target, actorUuid: uuid, actor });
  }
  return hydrated;
}

function targetRangeModifier(target, range, fallbackRangeModifier, fallbackRangeId = null) {
  const stored = target?.rangeModifier;
  if (stored !== null && stored !== undefined && Number.isInteger(Number(stored))) {
    return Number(stored);
  }
  const distance = target?.distance ?? target?.range ?? null;
  if (distance) {
    if (range?.enabled) return rangeModifierFor(range, distance);
    if (fallbackRangeId && distance === fallbackRangeId) return fallbackRangeModifier;
    return 0;
  }
  const fallback = Number(fallbackRangeModifier);
  return Number.isInteger(fallback) ? fallback : 0;
}

/** Restore only the resource/HP changes actually written by a previous result. */
export async function revertApplicationChanges(changes = []) {
  const byActor = new Map();
  // Consequences are reverted in the opposite order of their application so
  // clamped maximums unwind exactly as they were built.
  for (const change of [...(changes ?? [])].reverse()) {
    if (!change?.uuid) continue;
    if (!byActor.has(change.uuid)) byActor.set(change.uuid, []);
    byActor.get(change.uuid).push(change);
  }

  for (const [uuid, actorChanges] of byActor) {
    const actor = await resolveExactActor(uuid);
    if (!actor) continue;
    const update = {};
    let resources = null;
    for (const change of actorChanges) {
      if (change.kind === "custom") {
        resources ??= actor.system.toObject().customResources ?? [];
        const index = resources.findIndex(resource => resource.id === change.resourceId);
        if (index < 0) continue;
        const current = Math.max(0, Number(resources[index].value) || 0);
        const max = resourceMaxValue(resources[index], actor);
        const next = revertedValue(change, current, { max, clampMax: true });
        if (next !== current) {
          resources[index] = { ...resources[index], value: next };
        }
        continue;
      }
      const key = change.kind === "stress" ? "stress" : "health";
      const resource = actor.system?.resources?.[key];
      if (!resource) continue;
      const current = Math.max(0, Number(resource.value) || 0);
      const max = key === "health"
        ? (actor.system?.derived?.healthMax ?? resource.max ?? null)
        : null;
      const next = revertedValue(change, current, {
        max,
        clampMax: key === "health"
      });
      if (next !== current) update[`system.resources.${key}.value`] = next;
    }
    if (resources) update["system.customResources"] = resources;
    if (!Object.keys(update).length) continue;
    try {
      await actor.update(update);
    } catch {
      throw new YausRuleError("rerollRollbackFailed", {
        actor: actor.name
      });
    }
  }
}

async function revertAppliedTimeChange(change, message = null) {
  const normalized = normalizeTimeChange(change);
  if (!normalized || change?.applied !== true) return false;
  const reversal = await applyRollTimeChange({
    trigger: normalized.trigger,
    direction: normalized.direction === "revert" ? "advance" : "revert",
    phases: normalized.phases
  });
  warnTimeReplenishmentFailure(reversal);
  // Undo gains created by the original advance, or by the compensating advance
  // when the original roll reverted time. A compensating rewind creates none.
  const operation = normalized.direction === "advance"
    ? { from: change.previousPoint, to: change.appliedPoint }
    : { from: reversal?.previousPoint, to: reversal?.appliedPoint };
  if (operation.to) {
    await revertTimeReplenishment({
      ...operation,
      messageId: message?.id ?? ""
    });
  }
  return true;
}

export async function rollAttackDamage(baseFormula, additionalFormula, critConfig, critical) {
  const base = String(baseFormula ?? "").trim();
  const additional = String(additionalFormula ?? "").trim();
  const combined = [base, additional].filter(Boolean).join(" + ");
  const crit = normalizeCriticalConfig(critConfig);
  const extraFormula = criticalExtraFormula(crit, critical);
  const combinedValid = Boolean(combined && Roll.validate(combined));
  const extraValid = Boolean(extraFormula && Roll.validate(extraFormula));
  if (!combinedValid && !extraValid) return null;

  const rolls = [];
  let baseTotal = 0;
  let extraTotal = 0;
  if (combinedValid) {
    const roll = new Roll(combined);
    await roll.evaluate();
    rolls.push(roll);
    baseTotal = roll.total;
  }
  if (extraValid) {
    const roll = new Roll(extraFormula);
    await roll.evaluate();
    rolls.push(roll);
    extraTotal = roll.total;
  }
  const multiplier = criticalDamageMultiplier(crit, critical);
  return {
    damage: {
      formula: [combined, extraFormula].filter(Boolean).join(" + "),
      total: normalizedDamageTotal(baseTotal, extraTotal, multiplier),
      baseFormula: base || null,
      additionalFormula: additional || null,
      damageFormula: combined || null,
      baseTotal,
      critExtraFormula: extraFormula || null,
      critExtraTotal: extraTotal,
      critMultiplier: multiplier,
      critical: Boolean(critical),
      criticalText: multiplier > 1 ? "×2" : "",
      critMode: crit.mode,
      critEnabled: crit.enabled
    },
    rolls
  };
}

function normalizedDamageTotal(baseTotal, extraTotal, multiplier) {
  return (Number(baseTotal) || 0) * (Number(multiplier) || 1)
    + (Number(extraTotal) || 0);
}

function damageFormulaFrom(damage) {
  const combined = String(damage?.damageFormula ?? "").trim();
  if (combined) return combined;
  return [damage?.baseFormula, damage?.additionalFormula]
    .map(value => String(value ?? "").trim())
    .filter(Boolean)
    .join(" + ");
}

function stripDamageTerm(formula, term) {
  const text = String(formula ?? "").trim();
  const value = String(term ?? "").trim();
  if (!text || !value) return text;
  if (text === value) return "";
  const suffix = ` + ${value}`;
  const prefix = `${value} + `;
  if (text.endsWith(suffix)) return text.slice(0, -suffix.length).trim();
  if (text.startsWith(prefix)) return text.slice(prefix.length).trim();
  return text;
}

export async function rerollAttackDamage(previousDamage, critConfig, critical, {
  rerollDamage = false,
  baseFormula = "",
  additionalFormula = ""
} = {}) {
  if (rerollDamage) {
    return rollAttackDamage(baseFormula, additionalFormula, critConfig, critical);
  }
  if (!previousDamage) {
    return rollAttackDamage("", "", critConfig, critical);
  }

  const damage = { ...previousDamage };
  const crit = normalizeCriticalConfig(critConfig);
  const wasCritical = Boolean(damage.critical);
  const damageFormula = damageFormulaFrom(damage);
  const previousMultiplier = Number(damage.critMultiplier) || 1;
  const hasBaseTotal = damage.baseTotal !== null
    && damage.baseTotal !== undefined
    && Number.isFinite(Number(damage.baseTotal));
  let baseTotal = hasBaseTotal
    ? Number(damage.baseTotal)
    : (Number(damage.total) || 0) - (Number(damage.critExtraTotal) || 0);
  if (!hasBaseTotal && previousMultiplier > 1) {
    baseTotal /= previousMultiplier;
  }
  let extraFormula = String(damage.critExtraFormula ?? "").trim() || null;
  let extraTotal = Math.max(0, Number(damage.critExtraTotal) || 0);
  const rolls = [];

  if (crit.enabled && crit.mode === "addDamage") {
    if (critical && !wasCritical) {
      extraFormula = crit.damage || null;
      if (extraFormula && Roll.validate(extraFormula)) {
        const roll = new Roll(extraFormula);
        await roll.evaluate();
        rolls.push(roll);
        extraTotal = roll.total;
      } else {
        extraTotal = 0;
      }
    } else if (!critical) {
      extraFormula = null;
      extraTotal = 0;
    }
  } else {
    extraFormula = null;
    extraTotal = 0;
  }

  const multiplier = criticalDamageMultiplier(crit, critical);
  let formula = [damageFormula, extraFormula].filter(Boolean).join(" + ");
  if (!formula && damage.formula) {
    formula = stripDamageTerm(
      damage.formula,
      damage.critExtraFormula || (wasCritical ? crit.damage : "")
    );
  }
  const total = normalizedDamageTotal(baseTotal, extraTotal, multiplier);

  if (!formula && total === 0) {
    return { damage: null, rolls };
  }

  damage.formula = formula;
  damage.baseFormula = damage.baseFormula ?? null;
  damage.additionalFormula = damage.additionalFormula ?? null;
  damage.damageFormula = damageFormula || null;
  damage.baseTotal = baseTotal;
  damage.critExtraFormula = extraFormula;
  damage.critExtraTotal = extraTotal;
  damage.critMultiplier = multiplier;
  damage.critical = Boolean(critical);
  damage.criticalText = multiplier > 1 ? "×2" : "";
  damage.critMode = crit.mode;
  damage.critEnabled = crit.enabled;
  damage.total = total;
  return { damage, rolls };
}

export async function buildAttackTargets(targets, damage, resolved, {
  attacker = null,
  attackKind = "ranged",
  range = null,
  fallbackRangeModifier = 0,
  fallbackRangeId = null,
  changes = null,
  extraAttackerEffects = []
} = {}) {
  const attackTargets = [];
  const attackerEffects = [
    ...attackEffectsFor(attacker, "onHit", attackKind),
    ...(extraAttackerEffects ?? [])
  ];
  for (const target of await hydrateTargetActors(targets)) {
    const defense = Number(target.defense);
    if (!Number.isFinite(defense)) continue;
    const rangeModifier = targetRangeModifier(
      target,
      range,
      fallbackRangeModifier,
      fallbackRangeId
    );
    const distance = target.distance ?? target.range ?? null;
    const rangeDisabled = target.rangeDisabled === true
      || Boolean(distance && range && isRangeDisabled(range, distance));
    const total = targetAttackTotal(resolved, rangeModifier);
    const hit = !rangeDisabled && attackHitsTarget(total, defense, resolved);
    const halfDamage = hit && !resolved.criticalSuccess && total === defense;
    let fullDamage = null;
    let injuryCheckDC = null;
    let injuryLoss = 0;
    let damageApplied = false;
    let damagePending = false;
    let pendingDamage = null;
    let injury = false;
    let injuryThreshold = null;
    let damageAmount = null;
    if (hit) {
      const defenderEffects = attackEffectsFor(target.actor, "onBeingHit", attackKind);
      const deltas = resolveHitEffectDeltas({
        attackerEffects,
        defenderEffects,
        halfDamage,
        damage: Number(damage?.total ?? 0)
      });
      damageAmount = deltas.damage;
      fullDamage = deltas.fullDamage ?? damageAmount;
      const {
        targetHpDelta,
        targetStressDelta,
        attackerHpDelta,
        attackerStressDelta
      } = deltas;

      if (target.actor && (targetHpDelta !== 0 || targetStressDelta !== 0)) {
        const hasResources = Boolean(
          target.actor.system?.resources?.health
          || target.actor.system?.resources?.stress
        );
        if (!canUpdateActor(target.actor) && hasResources) {
          pendingDamage = pendingDamageEntry(
            target.actor,
            targetHpDelta,
            targetStressDelta
          );
          damagePending = true;
        } else {
          const result = await applyActorResourceDeltaDetailed(target.actor, {
            hp: targetHpDelta,
            stress: targetStressDelta
          }, changes);
          damageApplied = result.changed;
          if (result.error && hasResources) {
            pendingDamage = pendingDamageEntry(
              target.actor,
              targetHpDelta,
              targetStressDelta
            );
            damagePending = true;
          }
        }
        injuryThreshold = actorInjuryThreshold(target.actor);
        if ((damageApplied || damagePending) && targetHpDelta < 0) {
          injuryLoss = -targetHpDelta;
          injury = injuryLoss >= injuryThreshold;
          if (!injury && injuryLoss >= actorInjuryCheck(target.actor)) {
            injuryCheckDC = 8 + injuryLoss;
          }
        }
      }
      if (attacker && (attackerHpDelta !== 0 || attackerStressDelta !== 0)) {
        await applyActorResourceDelta(attacker, {
          hp: attackerHpDelta,
          stress: attackerStressDelta
        }, changes);
      }
    }
    attackTargets.push({
      name: target.name,
      img: target.img ?? "",
      actorUuid: target.actor?.uuid ?? target.actorUuid ?? "",
      defense,
      range: target.distance ?? target.range ?? null,
      rangeLabel: target.rangeLabel
        ?? (target.distance ? rangeBandLabel(target.distance) : ""),
      rangeModifier,
      rangeDisabled,
      total,
      hit,
      result: rangeDisabled ? "disabled" : hit ? "hit" : "miss",
      resultLabel: game.i18n.localize(
        rangeDisabled
          ? "YAUS.Equipped.Disabled"
          : hit ? "YAUS.Equipped.Hit" : "YAUS.Equipped.Miss"
      ),
      halfDamage,
      fullDamage,
      injuryCheckDC,
      injuryLoss,
      damageModifierText: hit && fullDamage !== Number(damage?.total ?? 0)
        ? signed(fullDamage - Number(damage?.total ?? 0)) : "",
      showDamage: hit && (Boolean(damage) || fullDamage > 0),
      damage: hit && (damage || fullDamage > 0) ? damageAmount : null,
      damageApplied,
      damagePending,
      pendingDamage,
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
  additionalDamage = "",
  damageMode = "",
  isAttack = false,
  targets = [],
  resourceId = null,
  resourceCost = 0,
  timeChange = null,
  distance = null,
  range = null,
  meleeWarning = false,
  melee = false,
  attackName = "",
  crit = null
} = {}) {
  assertCanEdit(actor);
  const additionalDamageFormula = normalizeAdditionalDamageFormula(additionalDamage);
  const criticalConfig = normalizeCriticalConfig(isAttack ? crit : null);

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
  const rangeModifier = rangeModifierFor(range, distanceBand);
  const penalties = rollPenalties(actor);
  const totalModifier = numericModifier
    + penalties.fatePenalty
    - penalties.stressPenalty
    + penalties.effectModifier;

  const chatData = actorChatData(actor);
  const { roll, rawDice } = await rollDice();
  const resolved = resolveRoll({
    rawDice,
    parameterValue,
    skillLevel,
    modifier: totalModifier,
    rangeModifier,
    difficulty: isAttack ? null : difficulty
  });

  const application = {
    changes: [],
    resourceCost: null
  };
  let resource = null;
  if (resourceEntry && spentResource) {
    const spent = await queueActorWrite(actor, () => spendCustomResourceForRoll(
      actor,
      resourceId,
      spentResource.cost,
      application.changes
    ));
    resource = {
      id: spent.id,
      name: spent.name,
      cost: spent.cost,
      remaining: spent.remaining
    };
    application.resourceCost = {
      id: spent.id,
      name: spent.name,
      cost: spent.cost
    };
  }

  let damage = null;
  let damageRolls = [];
  const baseDamageFormula = damageMode === "fists"
    ? resolveFistsDamageFormula(
      getFistsDamageFormula(),
      parameterValue,
      skillLevel
    ).trim()
    : String(damageFormula ?? "").trim();
  const validBaseFormula = baseDamageFormula && Roll.validate(baseDamageFormula)
    ? baseDamageFormula
    : "";
  const damageResult = await rollAttackDamage(
    validBaseFormula,
    additionalDamageFormula,
    criticalConfig,
    resolved.criticalSuccess
  );
  damage = damageResult?.damage ?? null;
  damageRolls = damageResult?.rolls ?? [];

  const rolls = [roll, ...damageRolls];
  orderDiceSoNiceRolls(rolls);
  const messageData = {
    ...chatData,
    rolls
  };
  // Creating the message starts the native animation (including interactive
  // throws). Publish no actionable flags until the last group has landed.
  const dice = isAttack && targets?.length ? getDiceSoNiceApi() : null;
  const useDice = dice && !dice.messageHookDisabled;
  let message;
  if (useDice && typeof dice.waitFor3DAnimationByMessageID === "function") {
    try {
      message = await ChatMessage.create({
        ...messageData,
        content: game.i18n.localize("YAUS.Chat.RollingAttack")
      });
      if (!message) throw new YausRuleError("unknownRoll");
      await waitForDiceSoNiceMessage(message, dice);
      await waitForDiceViewers(message);
      if (game.messages?.has?.(message.id) === false) throw new YausRuleError("unknownRoll");
    } catch (error) {
      if (application.changes.length) {
        await queueActorWrite(actor, () => revertApplicationChanges(application.changes));
      }
      throw error;
    }
  } else if (useDice) {
    // Clients exposing only showForRoll have no message completion API.
    await animateDiceSoNiceRolls(rolls, {
      speaker: messageData.speaker,
      whisper: messageData.whisper,
      blind: Boolean(messageData.blind)
    });
  }
  const critEffects = criticalAttackEffects(
    criticalConfig,
    resolved.criticalSuccess,
    melee ? "melee" : "ranged"
  );

  const attackTargets = isAttack
    ? await buildAttackTargets(targets, damage, resolved, {
      attacker: actor,
      attackKind: melee ? "melee" : "ranged",
      range,
      fallbackRangeModifier: rangeModifier,
      fallbackRangeId: distanceBand,
      changes: application.changes,
      extraAttackerEffects: critEffects
    })
    : [];
  const pendingDamage = collectPendingDamage(attackTargets);
  const rangeDisabledWarning = isAttack
    ? attackTargets.some(target => target.rangeDisabled)
    : Boolean(distanceBand && isRangeDisabled(range, distanceBand));
  const targetSummary = isAttack
    ? buildTargetSummary(attackTargets)
    : buildTargetSummary(targets);
  const critExp = await awardCritExp(actor, resolved);
  const requestedTimeChange = isAttack ? null : normalizeTimeChange(timeChange);
  let appliedTimeChange = null;
  if (requestedTimeChange && shouldApplyTimeChange(requestedTimeChange, resolved.outcome)) {
    try {
      appliedTimeChange = await applyRollTimeChange(requestedTimeChange);
      warnTimeReplenishmentFailure(appliedTimeChange);
    } catch (error) {
      console.error("YAUS | Failed to change Phase Clock time", error);
      const detail = error instanceof YausRuleError
        ? game.i18n.format(`YAUS.Errors.${error.code}`, error.data)
        : error?.message ?? String(error);
      ui.notifications?.warn(game.i18n.format("YAUS.Errors.phaseClockTimeFailed", {
        error: detail
      }));
    }
  }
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
    pendingDamage,
    targetSummary,
    resource,
    isAttack,
    attackName,
    meleeWarning,
    rangeDisabledWarning,
    critExp,
    rerolls,
    timeChange: appliedTimeChange
      ? { ...appliedTimeChange, text: timeChangeText(appliedTimeChange) }
      : null,
    tokenImages
  });
  const content = await renderRollCard(context);

  const card = {
    content,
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
          crit: criticalConfig,
          isAttack: Boolean(isAttack),
          melee: Boolean(melee),
          attackName: isAttack ? String(attackName ?? "").trim() : "",
          targets: attackTargets.map(target => ({ ...target })),
          targetSummary: targetSummary.map(target => ({ ...target })),
          pendingDamage: pendingDamage.map(entry => ({ ...entry })),
          critExp: critExp ? { ...critExp } : null,
          rerolls: [],
          application: {
            changes: application.changes.map(change => ({ ...change })),
            resourceCost: application.resourceCost ? { ...application.resourceCost } : null
          },
          timeChange: appliedTimeChange
            ? { ...appliedTimeChange, applied: true }
            : requestedTimeChange
              ? { ...requestedTimeChange, applied: false }
              : null,
          rolledAt: Date.now()
        }
      }
    }
  };
  // Updating only the content and flags avoids a second animation.
  if (message) {
    await message.update(card);
  } else {
    if (useDice) card.flags[DICE_SO_NICE_MODULE_ID] = { skip: true };
    message = await ChatMessage.create({ ...messageData, ...card });
  }
  return { resolved, message, roll };
}

function rerollTimeChangeTarget(change) {
  if (change?.applied !== true) return null;
  const normalized = normalizeTimeChange(change);
  if (!normalized || normalized.direction === "revert") return null;
  const to = normalizeTimePoint(change.appliedPoint);
  if (!to) return null;
  return {
    from: normalizeTimePoint(change.previousPoint),
    to
  };
}

/**
 * Project the reroll resource after reversing the previous result in the same
 * order the real rollback will use. Does not modify any actor or clock data.
 */
export function projectedRerollResourceValue(actor, {
  resourceId,
  changes = [],
  timeChange = null,
  originalResourceCost = null
} = {}) {
  if (!actor?.system) return null;
  if (resourceId === "fate") {
    return Math.max(0, Number(actor.system.resources?.fate?.value ?? 0) || 0);
  }

  const resources = actor.system.toObject().customResources ?? [];
  const resource = resources.find(entry => entry.id === resourceId);
  if (!resource) return null;
  let value = Math.max(0, Number(resource.value) || 0);
  const max = resourceMaxValue(resource, actor);

  // Regeneration is reversed before consequences/costs so maximum-value
  // clamping does not silently discard the refunded resource.
  const target = rerollTimeChangeTarget(timeChange);
  if (target && resource.type === "natural") {
    value = revertedReplenishment(resource.timeReplenish, value, {
      ...target,
      max
    }).value;
  }

  const list = Array.isArray(changes) ? changes : [];
  for (let index = list.length - 1; index >= 0; index -= 1) {
    const change = list[index];
    if (change?.uuid !== actor.uuid
      || change.kind !== "custom"
      || change.resourceId !== resourceId) continue;
    value = revertedValue(change, value, { max, clampMax: true });
  }

  if (originalResourceCost?.id === resourceId) {
    const cost = Math.max(0, Math.trunc(Number(originalResourceCost.cost) || 0));
    value = Math.max(0, value - cost);
  }
  return value;
}

function assertRerollResourceAvailable(actor, resourceId, amount, {
  changes = [],
  timeChange = null,
  originalResourceCost = null
} = {}) {
  const cost = Math.max(1, Math.trunc(Number(amount) || 1));
  const resource = actorResourceOptions(actor).find(entry => entry.id === resourceId);
  if (!resource) throw new YausRuleError("invalidResource");
  const projected = projectedRerollResourceValue(actor, {
    resourceId,
    changes,
    timeChange,
    originalResourceCost
  });
  if (projected === null || projected < cost) {
    throw new YausRuleError("insufficientResource", {
      resource: resource.name,
      cost,
      available: Math.max(0, projected ?? resource.value)
    });
  }

  if (originalResourceCost?.id && originalResourceCost.id !== resourceId) {
    const original = projectedRerollResourceValue(actor, {
      resourceId: originalResourceCost.id,
      changes,
      timeChange
    });
    const originalCost = Math.max(0, Math.trunc(Number(originalResourceCost.cost) || 0));
    if (original === null || original < originalCost) {
      throw new YausRuleError("insufficientResource", {
        resource: originalResourceCost.name,
        cost: originalCost,
        available: Math.max(0, original ?? 0)
      });
    }
  }
}

async function setRerollState(message, state) {
  await message.update({
    flags: {
      [SYSTEM_ID]: {
        roll: {
          rerollState: state
        }
      }
    }
  });
}

async function reportRerollFailure(message, error) {
  const detail = error instanceof YausRuleError
    ? game.i18n.format(`YAUS.Errors.${error.code}`, error.data)
    : error?.message ?? String(error);
  try {
    await setRerollState(message, {
      status: "failed",
      at: Date.now(),
      error: detail
    });
  } catch {
    // The original flag state remains blocked if even the failure marker cannot be written.
  }
  try {
    await ChatMessage.create({
      speaker: message.speaker,
      whisper: message.whisper,
      blind: Boolean(message.blind),
      content: `
        <div class="yaus chat-card system-warning">
          <header class="system-warning-header">${game.i18n.localize("YAUS.Chat.System")}</header>
          <p>${game.i18n.format("YAUS.Chat.RerollIncomplete", { error: escape(detail) })}</p>
        </div>
      `,
      style: CONST.CHAT_MESSAGE_STYLES.IC
    });
  } catch {
    // Notifications below still make the failure visible.
  }
  ui.notifications?.error(game.i18n.localize("YAUS.Errors.rerollBlocked"));
  return detail;
}

/**
 * Re-roll one or both dice of an existing roll card.
 */
export async function rerollRollMessage(message, actor, options = {}) {
  beginMessageOperation(message);
  try {
    return await rerollRollMessageInternal(message, actor, options);
  } finally {
    endMessageOperation(message);
  }
}

async function rerollRollMessageInternal(message, actor, {
  resourceId = "fate",
  amount = 1,
  dice = "both",
  rerollDamage = false
} = {}) {
  await assertCanRerollMessage(message, actor);
  const flags = message.flags?.[SYSTEM_ID]?.roll;
  const definition = getParameterDefinitions().find(entry => entry.id === flags.parameterId);
  if (!definition) throw new YausRuleError("unknownParameter");

  const previousApplication = flags.application ?? null;
  const recordedCost = previousApplication?.resourceCost;
  const costWasRecorded = Boolean(recordedCost
    && previousApplication?.changes?.some(change =>
      change.kind === "custom" && change.resourceId === recordedCost.id));
  const nextApplication = {
    changes: [],
    resourceCost: costWasRecorded ? { ...recordedCost } : null
  };

  // Check the new re-roll cost against the projected post-rollback state before
  // touching any actor or clock data.
  assertRerollResourceAvailable(actor, resourceId, amount, {
    changes: previousApplication?.changes ?? [],
    timeChange: flags.timeChange,
    originalResourceCost: nextApplication.resourceCost
  });
  await setRerollState(message, { status: "rolling", at: Date.now() });

  try {
    // Each reroll reverts the latest applied result, never the original result
    // repeatedly. Reroll costs are stored separately and are never refunded.
    // Reverse in the opposite order of application: time regeneration, critical
    // EXP, consequences, then the original resource cost.
    let timeChange = normalizeTimeChange(flags.timeChange)
      ? { ...flags.timeChange }
      : null;
    if (timeChange?.applied) {
      await revertAppliedTimeChange(timeChange, message);
      timeChange.applied = false;
    }

    if (flags.critExp?.amount) await refundCritExp(actor, flags.critExp);

    if (previousApplication?.changes?.length) {
      await revertApplicationChanges(previousApplication.changes);
    }

    // The original roll's resource cost is restored so the new result can record
    // and apply it again.
    if (nextApplication.resourceCost) {
      const restored = await spendCustomResourceForRoll(
        actor,
        nextApplication.resourceCost.id,
        nextApplication.resourceCost.cost,
        nextApplication.changes,
        { strict: false }
      );
      if (!restored) {
        throw new YausRuleError("originalResourceRestoreFailed", {
          resource: nextApplication.resourceCost.name
        });
      }
    }

    // Penalties use the reverted state, but not the re-roll cost itself.
    const penalties = rollPenalties(actor);
    const spent = await spendActorResource(actor, resourceId, amount);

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

    const criticalConfig = normalizeCriticalConfig(flags.crit);
    const previousDamage = flags.damage ?? null;
    const baseFormula = String(previousDamage?.baseFormula ?? "").trim();
    const additionalFormula = String(previousDamage?.additionalFormula ?? "").trim();
    const damageResult = await rerollAttackDamage(
      previousDamage,
      criticalConfig,
      resolved.criticalSuccess,
      {
        rerollDamage,
        baseFormula,
        additionalFormula
      }
    );
    const damage = damageResult?.damage ?? null;
    const damageRolls = damageResult?.rolls ?? [];
    const critEffects = criticalAttackEffects(
      criticalConfig,
      resolved.criticalSuccess,
      flags.melee ? "melee" : "ranged"
    );

    // A re-roll does not add a roll to the message, so Dice So Nice cannot
    // intercept it. Animate the new dice explicitly and only update the card
    // once they have landed.
    hideUnusedRerollDice(rerolledRoll, dice);
    const shown = await animateDiceSoNiceRolls([rerolledRoll, ...damageRolls], {
      user: message.author ?? game.user,
      whisper: message.whisper,
      blind: Boolean(message.blind),
      messageId: message.id,
      speaker: message.speaker ?? null
    });
    if (shown && flags.isAttack && flags.targets?.length) await waitForDiceViewers(message);

    const attackTargets = flags.isAttack
      ? await buildAttackTargets(
        foundry.utils.deepClone(flags.targets ?? []),
        damage,
        resolved,
        {
          attacker: actor,
          attackKind: flags.melee ? "melee" : "ranged",
          range: null,
          fallbackRangeModifier: rangeModifier,
          fallbackRangeId: flags.range?.id ?? null,
          changes: nextApplication.changes,
          extraAttackerEffects: critEffects
        }
      )
      : [];
    const pendingDamage = collectPendingDamage(attackTargets);
    const targetSummary = flags.isAttack
      ? buildTargetSummary(attackTargets)
      : (flags.targetSummary ?? []);
    const rangeDisabledWarning = flags.isAttack
      ? attackTargets.some(target => target.rangeDisabled)
      : Boolean(flags.rangeDisabled);
    const critExp = await awardCritExp(actor, resolved);

    if (timeChange) {
      if (shouldApplyTimeChange(timeChange, resolved.outcome)) {
        const applied = await applyRollTimeChange(timeChange);
        warnTimeReplenishmentFailure(applied);
        timeChange = { ...applied, applied: true };
      } else {
        timeChange = { ...timeChange, applied: false, appliedPoint: null };
      }
    }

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
    const resourceDisplay = flags.resource ? { ...flags.resource } : null;
    if (resourceDisplay?.id) {
      const current = (actor.system.customResources ?? [])
        .find(resource => resource.id === resourceDisplay.id);
      if (current) {
        resourceDisplay.remaining = Math.max(0, Number(current.value) || 0);
      }
    }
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
      pendingDamage,
      targetSummary,
      resource: resourceDisplay,
      isAttack: Boolean(flags.isAttack),
      attackName: flags.attackName ?? "",
      meleeWarning: Boolean(flags.meleeWarning),
      rangeDisabledWarning,
      critExp,
      rerolls,
      timeChange: timeChange?.applied
        ? { ...timeChange, text: timeChangeText(timeChange) }
        : null,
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
      crit: criticalConfig,
      targets: attackTargets,
      targetSummary,
      pendingDamage: pendingDamage.map(entry => ({ ...entry })),
      rangeDisabled: rangeDisabledWarning,
      critExp: critExp ? { ...critExp } : null,
      rerolls,
      application: {
        changes: nextApplication.changes.map(change => ({ ...change })),
        resourceCost: nextApplication.resourceCost ? { ...nextApplication.resourceCost } : null
      },
      resource: resourceDisplay,
      timeChange,
      melee: Boolean(flags.melee),
      rerollState: null,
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
  } catch (error) {
    const detail = await reportRerollFailure(message, error);
    throw new YausRuleError("rerollIncomplete", {
      error: detail
    });
  }
}
