import { actorChatData } from "../helpers/chat.mjs";
import { addItem } from "./actor-content.mjs";
import { notifyError } from "./actor-state.mjs";

const { DialogV2 } = foundry.applications.api;

function escape(value) {
  return foundry.utils.escapeHTML(String(value ?? ""));
}

/**
 * Read YAUS inventory drag data from a drop event.
 * @param {DragEvent} event
 * @returns {{ actorUuid: string, itemId: string } | null}
 */
export function readInventoryDragData(event) {
  const raw = event?.dataTransfer?.getData("text/plain") ?? "";
  if (!raw) return null;
  try {
    const data = JSON.parse(raw);
    return data?.type === "YausInventoryItem" ? data : null;
  } catch {
    return null;
  }
}

/**
 * Resolve the source actor and item referenced by inventory drag data.
 * @param {{ actorUuid?: string, itemId?: string }} data
 */
async function resolveInventorySource(data) {
  const sourceActor = data?.actorUuid ? await fromUuid(data.actorUuid) : null;
  if (!sourceActor) return null;
  const item = (sourceActor.system.equipment ?? [])
    .find(entry => entry.id === data.itemId);
  if (!item) return null;
  return { sourceActor, item };
}

async function postTransferMessage(sourceActor, itemName, quantity, targetActor, chatData) {
  const content = `
    <div class="yaus chat-card item-transfer-card">
      <p>${game.i18n.format("YAUS.Chat.ItemGiven", {
        source: escape(sourceActor.name),
        item: escape(itemName),
        quantity,
        target: escape(targetActor.name)
      })}</p>
    </div>
  `;
  await ChatMessage.create({ ...chatData, content });
}

/**
 * Ask whether an inventory item should be given or copied, then move the
 * requested quantity between two actor equipment arrays.
 */
export async function promptItemTransfer(sourceActor, item, targetActor) {
  if (!sourceActor || !targetActor || !item) return null;
  if (sourceActor.id === targetActor.id) return null;
  if (!sourceActor.isOwner && !game.user.isGM) return null;
  if (!targetActor.isOwner && !game.user.isGM) return null;

  const max = Math.max(0, Math.trunc(Number(item.quantity) || 0));
  if (max <= 0) return null;
  const content = `
    <div class="yaus-dialog-body">
      <p>${game.i18n.format("YAUS.ItemTransfer.Message", {
        item: escape(item.name),
        target: escape(targetActor.name)
      })}</p>
      <label class="form-field">
        <span>${game.i18n.localize("YAUS.ItemTransfer.Quantity")}</span>
        <input type="number" name="quantity" value="1" min="1" max="${max}" step="1" autofocus />
        <small>${game.i18n.format("YAUS.ItemTransfer.Available", { max })}</small>
      </label>
    </div>
  `;
  const readQuantity = action => (event, button) => ({
    action,
    quantity: Number(button.form.elements.namedItem("quantity")?.value ?? 1)
  });
  const result = await DialogV2.wait({
    classes: ["dialog", "yaus-input-dialog"],
    window: { title: game.i18n.localize("YAUS.ItemTransfer.Title") },
    content,
    buttons: [
      {
        action: "give",
        label: game.i18n.localize("YAUS.ItemTransfer.Give"),
        default: true,
        callback: readQuantity("give")
      },
      {
        action: "copy",
        label: game.i18n.localize("YAUS.ItemTransfer.Copy"),
        callback: readQuantity("copy")
      },
      {
        action: "cancel",
        label: game.i18n.localize("YAUS.Common.Close"),
        callback: () => null
      }
    ]
  });
  if (!result || typeof result !== "object") return null;

  const quantity = Math.max(1, Math.min(max, Math.trunc(Number(result.quantity) || 1)));
  try {
    const chatData = actorChatData(sourceActor);
    if (result.action === "give") {
      const equipment = sourceActor.system.toObject().equipment ?? [];
      const index = equipment.findIndex(entry => entry.id === item.id);
      if (index < 0) return null;
      const sourceItem = equipment[index];
      const sourceQuantity = Math.max(0, Math.trunc(Number(sourceItem.quantity) || 0));
      const amount = Math.min(quantity, sourceQuantity);
      if (amount <= 0) return null;
      const linked = (sourceActor.system.customResources ?? [])
        .some(resource => resource.linkedItemId === sourceItem.id);
      if (amount >= sourceQuantity && !linked) {
        equipment.splice(index, 1);
      } else {
        equipment[index] = {
          ...sourceItem,
          quantity: Math.max(0, sourceQuantity - amount),
          equipped: false
        };
      }
      await sourceActor.update({ "system.equipment": equipment });
      await addItem(targetActor, { ...item, quantity: amount, equipped: false });
      await postTransferMessage(sourceActor, item.name, amount, targetActor, chatData);
      return { action: "give", quantity: amount };
    }

    if (result.action === "copy") {
      await addItem(targetActor, { ...item, quantity, equipped: false });
      await postTransferMessage(sourceActor, item.name, quantity, targetActor, chatData);
      return { action: "copy", quantity };
    }
  } catch (error) {
    notifyError(error);
  }
  return null;
}

/**
 * Handle already-parsed inventory drag data dropped onto a target actor.
 * @param {{ type?: string, actorUuid?: string, itemId?: string }} data
 * @param {Actor} targetActor
 * @returns {Promise<boolean>} Whether the data was a YAUS inventory item.
 */
export async function handleInventoryTransferData(data, targetActor) {
  if (data?.type !== "YausInventoryItem") return false;
  if (!targetActor) return true;
  try {
    const source = await resolveInventorySource(data);
    if (!source) return true;
    await promptItemTransfer(source.sourceActor, source.item, targetActor);
  } catch (error) {
    notifyError(error);
  }
  return true;
}

