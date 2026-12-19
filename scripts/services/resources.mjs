import { actorChatData } from "../helpers/chat.mjs";
import { YausRuleError } from "../rules/errors.mjs";
import { sortedResourceEntries } from "../helpers/resources.mjs";
import { assertCanEdit } from "./actor-state.mjs";

function escape(value) {
  return foundry.utils.escapeHTML(String(value ?? ""));
}

function fateMax(actor) {
  return Math.max(
    0,
    Number(actor.system.derived?.fateMax ?? actor.system.resources.fate.max ?? 0)
  );
}

/** Resources that can be spent by Fate spending and rerolls. */
export function actorResourceOptions(actor) {
  const fateValue = Math.max(0, Number(actor.system.resources.fate.value ?? 0));
  const options = [{
    id: "fate",
    name: game.i18n.localize("YAUS.Stats.Fate"),
    value: fateValue,
    max: fateMax(actor),
    hasMax: true,
    type: "fate"
  }];
  for (const resource of sortedResourceEntries(actor.system.customResources ?? [], actor)) {
    options.push({
      id: resource.id,
      name: resource.name,
      value: Math.max(0, Number(resource.value) || 0),
      max: resource.hasMax ? resource.effectiveMax : null,
      hasMax: resource.hasMax,
      type: resource.type
    });
  }
  return options;
}

export async function spendActorResource(actor, resourceId, amount) {
  assertCanEdit(actor);
  const cost = Math.max(1, Math.trunc(Number(amount) || 1));
  if (resourceId === "fate") {
    const available = Math.max(0, Number(actor.system.resources.fate.value ?? 0));
    const name = game.i18n.localize("YAUS.Stats.Fate");
    if (available < cost) {
      throw new YausRuleError("insufficientResource", {
        resource: name,
        cost,
        available
      });
    }
    const remaining = available - cost;
    await actor.update({ "system.resources.fate.value": remaining });
    return { id: "fate", name, amount: cost, remaining };
  }

  const resources = actor.system.toObject().customResources ?? [];
  const index = resources.findIndex(entry => entry.id === resourceId);
  if (index < 0) throw new YausRuleError("invalidResource");
  const resource = resources[index];
  const available = Math.max(0, Number(resource.value) || 0);
  if (available < cost) {
    throw new YausRuleError("insufficientResource", {
      resource: resource.name,
      cost,
      available
    });
  }
  const remaining = available - cost;
  resources[index] = { ...resource, value: remaining };
  await actor.update({ "system.customResources": resources });
  return { id: resource.id, name: resource.name, amount: cost, remaining };
}

export async function refillFate(actor, amount = 1) {
  assertCanEdit(actor);
  const step = Math.max(1, Math.trunc(Number(amount) || 1));
  const current = Math.max(0, Number(actor.system.resources.fate.value ?? 0));
  const max = fateMax(actor);
  const next = Math.min(max, current + step);
  if (next === current) return current;
  await actor.update({ "system.resources.fate.value": next });
  return next;
}

export async function postResourceSpendMessage(
  actor, resourceName, amount, description, chatData = actorChatData(actor)
) {
  const content = `
    <div class="yaus chat-card resource-spend-card">
      <p>${game.i18n.format("YAUS.FateSpending.ChatMessage", {
        actor: escape(actor.name),
        amount,
        resource: escape(resourceName)
      })}</p>
      <p class="resource-spend-description">${escape(description).replaceAll("\n", "<br>")}</p>
    </div>
  `;
  await ChatMessage.create({ ...chatData, content });
}
