import { SYSTEM_ID } from "../config.mjs";
import { getParameterDefinitions } from "../settings.mjs";
import { effectRows } from "../helpers/effects.mjs";
import { itemTypeIcon, itemTypeLabel, weaponAttackData } from "../helpers/items.mjs";
import {
  addResource,
  deleteItem,
  updateItem,
  updateResource
} from "../services/actor-content.mjs";
import { notifyError } from "../services/actor-state.mjs";
import { confirmDelete, openItemDialog } from "./form-dialogs.mjs";
import { YausRollDialog } from "./roll-dialog.mjs";

const { DialogV2 } = foundry.applications.api;

function signed(value) {
  const number = Number(value) || 0;
  if (number > 0) return `+${number}`;
  if (number < 0) return `−${Math.abs(number)}`;
  return "0";
}

export async function openItemViewer(actor, itemId) {
  const item = (actor.system.equipment ?? []).find(entry => entry.id === itemId);
  if (!item) return;

  const definitions = getParameterDefinitions();
  const effects = effectRows(item.effects, definitions, null, actor.system.skills ?? []);
  const attack = weaponAttackData(item, actor);
  const showDefense = item.type === "armor";
  const damage = String(item.damage ?? "").trim();
  const linkedResource = (actor.system.customResources ?? [])
    .find(resource => resource.linkedItemId === itemId) ?? null;
  const context = {
    item,
    linkedResource,
    typeIcon: itemTypeIcon(item.type),
    typeLabel: itemTypeLabel(item.type),
    effects,
    attack,
    damage,
    showDamage: item.type === "weapon" && Boolean(damage),
    showDefense,
    defenseText: signed(item.defense),
    hasDetails: effects.length > 0 || showDefense || Boolean(attack),
    labels: {
      edit: game.i18n.localize("YAUS.Common.Edit"),
      delete: game.i18n.localize("YAUS.Common.Delete"),
      effects: game.i18n.localize("YAUS.ItemViewer.Effects"),
      attacks: game.i18n.localize("YAUS.ItemViewer.Attacks"),
      attack: game.i18n.localize("YAUS.ItemViewer.Attack"),
      damage: game.i18n.localize("YAUS.ItemViewer.Damage"),
      defense: game.i18n.localize("YAUS.ItemViewer.Defense"),
      resource: game.i18n.localize("YAUS.Roll.Resource"),
      description: game.i18n.localize("YAUS.ItemDialog.Description"),
      changeImage: game.i18n.localize("YAUS.ItemDialog.ChooseImage"),
      convertResource: game.i18n.localize("YAUS.ItemConvert.Button"),
      linked: game.i18n.localize("YAUS.ItemConvert.LinkedTo"),
      noDetails: game.i18n.localize("YAUS.ItemViewer.NoDetails"),
      close: game.i18n.localize("YAUS.Common.Close")
    }
  };

  const content = await foundry.applications.handlebars.renderTemplate(
    `systems/${SYSTEM_ID}/templates/apps/item-viewer.hbs`,
    context
  );
  const contentElement = document.createElement("div");
  contentElement.innerHTML = content;

  return foundry.applications.api.DialogV2.prompt({
    classes: ["dialog", "yaus-input-dialog"],
    window: { title: item.name },
    position: { width: 720 },
    content: contentElement,
    ok: { label: context.labels.close },
    render: (event, dialog) => {
      const root = dialog.element;
      root.querySelector("[data-item-edit]")?.addEventListener("click", async () => {
        try {
          const current = (actor.system.equipment ?? []).find(entry => entry.id === itemId);
          if (!current) return;
          await dialog.close();
          const data = await openItemDialog(current, {
            skills: actor.system.skills ?? [],
            resources: actor.system.customResources ?? [],
            actor
          });
          if (!data) {
            openItemViewer(actor, itemId);
            return;
          }
          await updateItem(actor, itemId, data);
          openItemViewer(actor, itemId);
        } catch (error) {
          notifyError(error);
        }
      });

      root.querySelector("[data-item-delete]")?.addEventListener("click", async () => {
        try {
          const current = (actor.system.equipment ?? []).find(entry => entry.id === itemId);
          if (!current) return;
          const confirmed = await confirmDelete(
            game.i18n.localize("YAUS.Item.DeleteTitle"),
            game.i18n.format("YAUS.Item.DeleteMessage", { name: current.name })
          );
          if (!confirmed) return;
          await deleteItem(actor, itemId);
          await dialog.close();
        } catch (error) {
          notifyError(error);
        }
      });

      root.querySelector("[data-item-image]")?.addEventListener("click", async () => {
        try {
          const current = (actor.system.equipment ?? []).find(entry => entry.id === itemId);
          if (!current) return;
          const picker = new FilePicker.implementation({
            type: "image",
            current: current.img ?? "",
            callback: async path => {
              try {
                await updateItem(actor, itemId, { img: path });
                const button = root.querySelector("[data-item-image]");
                if (button) {
                  button.innerHTML = `<img src="${foundry.utils.escapeHTML(path)}" alt="${foundry.utils.escapeHTML(current.name)}" />`;
                }
              } catch (error) {
                notifyError(error);
              }
            }
          });
          await picker.browse();
        } catch (error) {
          notifyError(error);
        }
      });

      root.querySelector("[data-convert-resource]")?.addEventListener("click", async () => {
        try {
          const current = (actor.system.equipment ?? []).find(entry => entry.id === itemId);
          if (!current) return;
          const choice = await DialogV2.wait({
            classes: ["dialog", "yaus-input-dialog"],
            window: { title: game.i18n.localize("YAUS.ItemConvert.Title") },
            content: `<div class="yaus-dialog-body"><p>${game.i18n.localize("YAUS.ItemConvert.Message")}</p></div>`,
            buttons: [
              {
                action: "delete",
                label: game.i18n.localize("YAUS.ItemConvert.Delete"),
                default: true
              },
              {
                action: "keep",
                label: game.i18n.localize("YAUS.ItemConvert.Keep")
              },
              {
                action: "linked",
                label: game.i18n.localize("YAUS.ItemConvert.Linked")
              },
              {
                action: "cancel",
                label: game.i18n.localize("YAUS.Common.Cancel")
              }
            ]
          });
          if (choice !== "delete" && choice !== "keep" && choice !== "linked") return;
          const currentLinked = (actor.system.customResources ?? [])
            .find(resource => resource.linkedItemId === itemId) ?? null;
          if (currentLinked) {
            await updateResource(actor, currentLinked.id, {
              name: current.name,
              description: current.description ?? "",
              type: currentLinked.type,
              value: Math.max(0, Math.trunc(Number(current.quantity) || 0)),
              max: currentLinked.max,
              linkedItemId: current.id
            });
            if (choice === "delete") await deleteItem(actor, itemId);
          } else {
            await addResource(actor, {
              name: current.name,
              description: current.description ?? "",
              type: "ordinary",
              value: Math.max(0, Math.trunc(Number(current.quantity) || 0)),
              max: null,
              linkedItemId: choice === "linked" ? current.id : ""
            });
            if (choice === "delete") await deleteItem(actor, itemId);
          }
          await dialog.close();
        } catch (error) {
          notifyError(error);
        }
      });

      root.querySelector("[data-roll-attack]")?.addEventListener("click", () => {
        try {
          const current = (actor.system.equipment ?? []).find(entry => entry.id === itemId);
          if (!current) return;
          const data = weaponAttackData(current, actor);
          if (!data) return;
          new YausRollDialog({
            actor,
            parameterId: data.parameterId,
            skillId: data.skillId,
            modifier: data.modifier,
            damageFormula: data.damage,
            resourceId: data.resourceId,
            resourceCost: data.resourceCost,
            useResource: Boolean(data.resourceId && data.resourceCost > 0),
            range: data.range,
            melee: data.melee,
            attack: true,
            attackName: current.name,
            crit: data.crit
          }).render({ force: true });
        } catch (error) {
          notifyError(error);
        }
      });
    }
  });
}
