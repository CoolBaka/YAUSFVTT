import { actorChatData } from "../helpers/chat.mjs";
import { SYSTEM_ID } from "../config.mjs";
import { mapDieFace } from "../rules/dice.mjs";
import { YausRuleError } from "../rules/errors.mjs";

const QUICK_ROLL_TEMPLATE = `systems/${SYSTEM_ID}/templates/chat/quick-roll-card.hbs`;

function rawDice(roll) {
  return roll.dice.flatMap(die => die.results.map(result => Number(result.result)));
}

/** Map raw d6 faces for a quick roll, or leave them raw. */
export function quickRollValues(raw, mapped) {
  const dice = (raw ?? []).map(value => mapped ? mapDieFace(Number(value)) : Number(value));
  return {
    dice,
    total: dice.reduce((sum, value) => sum + value, 0)
  };
}

async function quickRoll(actor, { formula, mapped, titleKey }) {
  if (!actor) throw new YausRuleError("noPermission");
  const chatData = actorChatData(actor);
  const roll = new Roll(formula);
  await roll.evaluate();
  const raw = rawDice(roll);
  const result = quickRollValues(raw, mapped);
  const content = await foundry.applications.handlebars.renderTemplate(
    QUICK_ROLL_TEMPLATE,
    {
      actor: { name: actor.name, img: actor.img },
      title: game.i18n.localize(titleKey),
      mapped,
      rawDiceText: raw.join(", "),
      mappedDiceText: result.dice.join(" + "),
      total: result.total,
      labels: {
        rawDice: game.i18n.localize("YAUS.Chat.RawDice"),
        mappedDice: game.i18n.localize("YAUS.Chat.MappedDice"),
        total: game.i18n.localize("YAUS.Chat.Total")
      }
    }
  );
  return ChatMessage.create({
    ...chatData,
    content,
    rolls: [roll]
  });
}

/** Roll 2d6 using YAUS face mapping. */
export async function rollClearDice(actor) {
  return quickRoll(actor, {
    formula: "2d6",
    mapped: true,
    titleKey: "YAUS.QuickRoll.ClearTitle"
  });
}

/** Roll 1d6 without YAUS face mapping. */
export async function rollJustD6(actor) {
  return quickRoll(actor, {
    formula: "1d6",
    mapped: false,
    titleKey: "YAUS.QuickRoll.JustD6Title"
  });
}
