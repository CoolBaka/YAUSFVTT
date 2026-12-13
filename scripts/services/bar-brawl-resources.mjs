import {
  remapBarMap,
  remapResourceAttribute,
  resourceIndexMap
} from "../helpers/bar-brawl-resources.mjs";

function remapTokenData(token, indexMap) {
  const update = {};
  const bars = remapBarMap(token?.flags?.barbrawl?.resourceBars, indexMap);
  if (bars) update["flags.barbrawl.resourceBars"] = bars;
  const bar1 = remapResourceAttribute(token?.bar1?.attribute, indexMap);
  if (bar1 !== token?.bar1?.attribute) update["bar1.attribute"] = bar1;
  const bar2 = remapResourceAttribute(token?.bar2?.attribute, indexMap);
  if (bar2 !== token?.bar2?.attribute) update["bar2.attribute"] = bar2;
  return update;
}

function prefixed(update, prefix) {
  return Object.fromEntries(
    Object.entries(update).map(([key, value]) => [`${prefix}${key}`, value])
  );
}

/**
 * Keep Bar Brawl resource-bar attributes pointing at the same custom resources
 * after a resource is deleted, inserted, or reordered.
 */
export async function syncBarBrawlResourceIndices(actor, previousResources = []) {
  if (!actor) return false;
  if (globalThis.game?.modules?.get?.("barbrawl")?.active !== true) return false;
  if (!previousResources.length) return false;

  const nextResources = actor.system.toObject().customResources ?? [];
  const indexMap = resourceIndexMap(previousResources, nextResources);

  // An unlinked token actor owns the token document's bars directly.
  if (actor.token) {
    const tokenUpdate = remapTokenData(actor.token, indexMap);
    if (Object.keys(tokenUpdate).length) await actor.token.update(tokenUpdate);
    return true;
  }

  const prototypeUpdate = remapTokenData(actor.prototypeToken, indexMap);
  const prototypePaths = prefixed(prototypeUpdate, "prototypeToken.");
  if (Object.keys(prototypePaths).length) await actor.update(prototypePaths);

  for (const scene of globalThis.game?.scenes ?? []) {
    const updates = [];
    for (const token of scene.tokens ?? []) {
      if (token.actorId !== actor.id || token.actorLink !== true) continue;
      const update = remapTokenData(token, indexMap);
      if (Object.keys(update).length) updates.push({ _id: token.id, ...update });
    }
    if (!updates.length) continue;
    try {
      await scene.updateEmbeddedDocuments("Token", updates);
    } catch (error) {
      console.warn("YAUS | Failed to remap Bar Brawl resource indexes on placed tokens", error);
    }
  }
  return true;
}
