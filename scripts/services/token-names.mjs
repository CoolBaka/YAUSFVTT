import { NPC_ACTOR_TYPES } from "../config.mjs";
import { assertGM } from "./actor-state.mjs";

function actorTypesForGroup(group) {
  return group === "npc" ? NPC_ACTOR_TYPES : ["character"];
}

/** Default token name inherited from an actor's sheet name. */
export function inheritedTokenName(actor) {
  return String(actor?.name ?? "").trim();
}

/**
 * Force prototype tokens and placed tokens to use their actor sheet names.
 * @param {"npc"|"character"} group
 * @returns {Promise<{actors: number, tokens: number}>}
 */
export async function forceInheritTokenNames(group) {
  assertGM();
  const types = actorTypesForGroup(group);
  const actors = (game.actors ?? []).filter(actor => types.includes(actor.type));
  if (!actors.length) return { actors: 0, tokens: 0 };

  const names = new Map();
  const actorUpdates = [];
  for (const actor of actors) {
    const name = inheritedTokenName(actor);
    names.set(actor.id, name);
    if (String(actor.prototypeToken?.name ?? "") !== name) {
      actorUpdates.push({ _id: actor.id, "prototypeToken.name": name });
    }
  }
  if (actorUpdates.length) await Actor.updateDocuments(actorUpdates);

  let tokens = 0;
  for (const scene of game.scenes ?? []) {
    const updates = [];
    for (const token of scene.tokens ?? []) {
      const name = names.get(token.actorId);
      if (name === undefined || String(token.name ?? "") === name) continue;
      updates.push({ _id: token.id, name });
    }
    if (!updates.length) continue;
    tokens += updates.length;
    await scene.updateEmbeddedDocuments("Token", updates);
  }
  return { actors: actors.length, tokens };
}
