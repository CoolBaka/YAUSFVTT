import { SYSTEM_ID } from "../config.mjs";
import { resolveRoll } from "../rules/dice.mjs";
import { YausRuleError } from "../rules/errors.mjs";
import { readParameterValue } from "../rules/parameters.mjs";
import {
  getFistsDamageFormula,
  getParameterDefinitions,
  resolveFistsDamageFormula
} from "../settings.mjs";
import { parameterAbbreviation, parameterLabel } from "../helpers/parameters.mjs";
import {
  isRangeDisabled,
  rangeBandLabel,
  rangeModifierFor
} from "../helpers/range.mjs";
import { RANGE_BAND_IDS } from "../config.mjs";
import { assertCanEdit } from "./actor-state.mjs";

function signed(value) {
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${Math.abs(value)}`;
  return "+0";
}

function activeDice(roll) {
  return roll.dice.flatMap(term => {
    return term.results.filter(result => result.active).map(result => result.result);
  });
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
  meleeWarning = false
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

  const skillLevel = Number(skill?.level ?? 0);
  const numericModifier = Number(modifier ?? 0);
  if (!Number.isInteger(numericModifier)) throw new YausRuleError("invalidModifier");

  const distanceBand = distance ? String(distance) : null;
  if (distanceBand && !RANGE_BAND_IDS.includes(distanceBand)) {
    throw new YausRuleError("invalidRange");
  }
  if (distanceBand && isRangeDisabled(range, distanceBand)) {
    throw new YausRuleError("rangeDisabled", { range: rangeBandLabel(distanceBand) });
  }
  const rangeModifier = rangeModifierFor(range, distanceBand);

  const roll = new Roll("2d6");
  await roll.evaluate();
  const rawDice = activeDice(roll);
  if (rawDice.length !== 2) throw new YausRuleError("invalidDiceCount");

  const resolved = resolveRoll({
    rawDice,
    parameterValue,
    skillLevel,
    modifier: numericModifier,
    rangeModifier,
    difficulty: isAttack ? null : difficulty
  });

  const label = parameterLabel(definition);
  const abbreviation = parameterAbbreviation(definition);
  const outcomeKey = `YAUS.Outcomes.${resolved.outcome}`;
  const outcomeLabel = game.i18n.localize(outcomeKey);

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

  const attackTargets = [];
  if (isAttack) {
    for (const target of targets ?? []) {
      const defense = Number(target.defense);
      if (!Number.isFinite(defense)) continue;
      const hit = resolved.total >= defense;
      let damageApplied = false;
      if (hit && damage && target.actor) {
        const path = target.actor.system?.resources?.health
          ? "system.resources.health.value"
          : target.actor.system?.attributes?.hp
            ? "system.attributes.hp.value"
            : null;
        if (path) {
          const amount = Math.max(0, Number(damage.total ?? 0));
          const current = Number(foundry.utils.getProperty(target.actor, path) ?? 0);
          const next = Math.max(0, current - amount);
          try {
            await target.actor.update({ [path]: next });
            damageApplied = true;
          } catch (error) {
            damageApplied = false;
          }
        }
      }
      attackTargets.push({
        name: target.name,
        img: target.img ?? "",
        defense,
        range: target.range ?? null,
        rangeLabel: target.rangeLabel ?? "",
        hit,
        result: hit ? "hit" : "miss",
        resultLabel: game.i18n.localize(hit ? "YAUS.Equipped.Hit" : "YAUS.Equipped.Miss"),
        damage: hit && damage ? Number(damage.total ?? 0) : null,
        damageApplied
      });
    }
  }

  const targetSummary = isAttack
    ? attackTargets.map(target => ({
      name: target.name,
      img: target.img,
      defense: target.defense
    }))
    : (targets ?? []).map(target => ({
      name: target.name,
      img: target.img ?? "",
      defense: target.defense
    }));

  const context = {
    actor: {
      name: actor.name,
      img: actor.img,
      tokenImg: actor.prototypeToken?.texture?.src || actor.img
    },
    skill: skill ? { name: skill.name, level: skill.level, professional: skill.professional } : null,
    parameter: {
      id: definition.id,
      label,
      abbreviation,
      value: parameterValue
    },
    rawDice: resolved.rawDice,
    mappedDice: resolved.mappedDice,
    rawDiceText: resolved.rawDice.join(", "),
    mappedDiceText: resolved.mappedDice.join(" + "),
    modifier: resolved.modifier,
    modifierText: signed(resolved.modifier),
    total: resolved.total,
    difficulty: resolved.difficulty,
    hasDifficulty: resolved.difficulty !== null,
    damage,
    hasDamage: Boolean(damage),
    resource,
    hasResource: Boolean(resource),
    range: distanceBand ? {
      id: distanceBand,
      label: rangeBandLabel(distanceBand),
      modifier: rangeModifier
    } : null,
    hasRange: Boolean(distanceBand),
    rangeModifierText: signed(rangeModifier),
    isAttack: Boolean(isAttack),
    meleeWarning: Boolean(meleeWarning),
    attackTargets,
    hasAttackTargets: attackTargets.length > 0,
    targets: targetSummary,
    hasTargets: targetSummary.length > 0,
    outcome: resolved.outcome,
    outcomeLabel,
    critical: resolved.criticalSuccess || resolved.criticalFailure,
    labels: {
      title: game.i18n.localize("YAUS.Chat.Title"),
      skill: game.i18n.localize("YAUS.Chat.Skill"),
      parameter: game.i18n.localize("YAUS.Chat.Parameter"),
      modifier: game.i18n.localize("YAUS.Chat.Modifier"),
      total: game.i18n.localize("YAUS.Chat.Total"),
      difficulty: game.i18n.localize("YAUS.Chat.Difficulty"),
      rawDice: game.i18n.localize("YAUS.Chat.RawDice"),
      mappedDice: game.i18n.localize("YAUS.Chat.MappedDice"),
      damage: game.i18n.localize("YAUS.Chat.Damage"),
      resource: game.i18n.localize("YAUS.Chat.Resource"),
      resourceRemaining: game.i18n.localize("YAUS.Chat.ResourceRemaining"),
      range: game.i18n.localize("YAUS.Roll.Range"),
      rangeModifier: game.i18n.localize("YAUS.Roll.RangeModifier"),
      notInCqbWarning: game.i18n.localize("YAUS.Roll.NotInCqbWarning"),
      targets: targetSummary.length === 1
        ? game.i18n.localize("YAUS.Chat.Target")
        : game.i18n.localize("YAUS.Roll.Targets"),
      defense: game.i18n.localize("YAUS.Roll.Defense"),
      hit: game.i18n.localize("YAUS.Equipped.Hit"),
      miss: game.i18n.localize("YAUS.Equipped.Miss"),
      outcome: game.i18n.localize("YAUS.Chat.Outcome"),
      noSkill: game.i18n.localize("YAUS.Roll.NoSkill")
    }
  };

  const content = await foundry.applications.handlebars.renderTemplate(
    `systems/${SYSTEM_ID}/templates/chat/roll-card.hbs`,
    context
  );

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
          parameterLabel: label,
          parameterAbbreviation: abbreviation,
          skill: skill ? {
            id: skill.id,
            name: skill.name,
            level: skill.level,
            professional: Boolean(skill.professional)
          } : null,
          modifier: resolved.modifier,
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
          damage: damage ? { ...damage } : null,
          isAttack: Boolean(isAttack),
          targets: attackTargets.map(target => ({ ...target })),
          targetSummary: targetSummary.map(target => ({ ...target })),
          rolledAt: Date.now()
        }
      }
    }
  });

  return { resolved, message, roll };
}
