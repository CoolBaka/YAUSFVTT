import { SYSTEM_ID } from "../config.mjs";
import { resolveRoll } from "../rules/dice.mjs";
import { YausRuleError } from "../rules/errors.mjs";
import { readParameterValue } from "../rules/parameters.mjs";
import { getParameterDefinitions } from "../settings.mjs";
import { parameterAbbreviation, parameterLabel } from "../helpers/parameters.mjs";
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
  difficulty = null
} = {}) {
  assertCanEdit(actor);

  const definitions = getParameterDefinitions();
  const definition = definitions.find(entry => entry.id === parameterId);
  if (!definition) throw new YausRuleError("unknownParameter");

  const parameters = actor.system.toObject().parameters;
  const parameterValue = readParameterValue(parameters, definition);
  const skill = skillId
    ? (actor.system.skills ?? []).find(entry => entry.id === skillId) ?? null
    : null;
  if (skillId && !skill) throw new YausRuleError("unknownSkill");

  const skillLevel = Number(skill?.level ?? 0);
  const numericModifier = Number(modifier ?? 0);
  if (!Number.isInteger(numericModifier)) throw new YausRuleError("invalidModifier");

  const roll = new Roll("2d6");
  await roll.evaluate();
  const rawDice = activeDice(roll);
  if (rawDice.length !== 2) throw new YausRuleError("invalidDiceCount");

  const resolved = resolveRoll({
    rawDice,
    parameterValue,
    skillLevel,
    modifier: numericModifier,
    difficulty
  });

  const label = parameterLabel(definition);
  const abbreviation = parameterAbbreviation(definition);
  const outcomeKey = `YAUS.Outcomes.${resolved.outcome}`;
  const outcomeLabel = game.i18n.localize(outcomeKey);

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
    rolls: [roll],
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
          rolledAt: Date.now()
        }
      }
    }
  });

  return { resolved, message, roll };
}
