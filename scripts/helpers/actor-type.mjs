import { actorTokensAreLinked, isYausActorType } from "../config.mjs";

const NPC_RANDOM_PRESETS = Object.freeze(["weak", "normal", "strong"]);

/** Build the document update required to change a YAUS actor's sub-type. */
export function actorTypeChangeUpdate(actor, nextType) {
  if (!actor || !isYausActorType(nextType) || nextType === actor.type) return null;

  const system = { ...(actor.system?.toObject?.() ?? {}) };
  if (nextType === "character") {
    delete system.npc;
  } else {
    const current = system.npc ?? {};
    system.npc = {
      ...current,
      randomPreset: NPC_RANDOM_PRESETS.includes(current.randomPreset)
        ? current.randomPreset
        : "normal",
      randomConfirmed: Boolean(current.randomConfirmed),
      boss: Boolean(current.boss)
    };
  }

  return {
    type: nextType,
    system,
    prototypeToken: { actorLink: actorTokensAreLinked(nextType) }
  };
}
