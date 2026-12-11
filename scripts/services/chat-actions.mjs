import { SYSTEM_ID } from "../config.mjs";
import { actorResourceOptions } from "./resources.mjs";
import { rerollRollMessage } from "./rolls.mjs";
import { notifyError } from "./actor-state.mjs";

const { DialogV2 } = foundry.applications.api;

function escape(value) {
  return foundry.utils.escapeHTML(String(value ?? ""));
}

async function openRerollDialog(message, actor) {
  const flags = message.flags?.[SYSTEM_ID]?.roll;
  if (!flags) return;
  const resources = actorResourceOptions(actor).map(resource => ({
    ...resource,
    selected: resource.id === "fate",
    label: resource.hasMax
      ? `${resource.name} (${resource.value} / ${resource.max})`
      : `${resource.name} (${resource.value})`
  }));
  const content = await foundry.applications.handlebars.renderTemplate(
    `systems/${SYSTEM_ID}/templates/dialogs/reroll.hbs`,
    {
      resources,
      canRerollDamage: Boolean(flags.isAttack && flags.damage?.formula),
      labels: {
        message: game.i18n.format("YAUS.Reroll.Message", { actor: escape(actor.name) }),
        resource: game.i18n.localize("YAUS.Reroll.Resource"),
        amount: game.i18n.localize("YAUS.Reroll.Amount"),
        dice: game.i18n.localize("YAUS.Reroll.Dice"),
        first: game.i18n.localize("YAUS.Reroll.First"),
        second: game.i18n.localize("YAUS.Reroll.Second"),
        both: game.i18n.localize("YAUS.Reroll.Both"),
        rerollDamage: game.i18n.localize("YAUS.Reroll.RerollDamage")
      }
    }
  );
  const result = await DialogV2.wait({
    classes: ["dialog", "yaus-input-dialog"],
    window: { title: game.i18n.localize("YAUS.Reroll.Title") },
    content,
    buttons: [
      {
        action: "reroll",
        label: game.i18n.localize("YAUS.Reroll.Confirm"),
        default: true,
        callback: (event, button) => ({
          action: "reroll",
          ...new FormDataExtended(button.form).object
        })
      },
      {
        action: "cancel",
        label: game.i18n.localize("YAUS.Common.Close"),
        callback: () => null
      }
    ]
  });
  if (!result || result.action !== "reroll") return;
  try {
    await rerollRollMessage(message, actor, {
      resourceId: String(result.resourceId ?? "fate"),
      amount: Math.max(1, Math.trunc(Number(result.amount) || 1)),
      dice: ["first", "second", "both"].includes(result.dice) ? result.dice : "both",
      rerollDamage: result.rerollDamage === true
        || result.rerollDamage === "true"
        || result.rerollDamage === "on"
    });
  } catch (error) {
    notifyError(error);
  }
}

async function resolveRollActor(message) {
  const flags = message.flags?.[SYSTEM_ID]?.roll;
  if (!flags?.actorUuid) return null;
  try {
    const actor = await fromUuid(flags.actorUuid);
    return actor?.documentName === "Actor" ? actor : null;
  } catch {
    return null;
  }
}

export function registerChatActions() {
  Hooks.on("renderChatMessageHTML", (message, html) => {
    const button = html.querySelector?.("[data-action='yausReroll']");
    if (!button) return;
    button.hidden = true;
    const flags = message.flags?.[SYSTEM_ID]?.roll;
    if (!flags) {
      button.remove();
      return;
    }
    button.dataset.messageId = message.id;
    void resolveRollActor(message).then(actor => {
      if (!actor || (!actor.isOwner && !game.user.isGM)) {
        button.remove();
        return;
      }
      button.hidden = false;
      button.addEventListener("click", async event => {
        event.preventDefault();
        event.stopPropagation();
        if (button.disabled) return;
        button.disabled = true;
        try {
          await openRerollDialog(message, actor);
        } finally {
          button.disabled = false;
        }
      });
    });
  });
}
