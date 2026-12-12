export const TOKEN_HUD_WILDCARD_ID = "token-hud-wildcard";

/** @returns {boolean} True when the Token HUD Wildcard module is active. */
export function tokenHudWildcardActive(gameRef = globalThis.game) {
  return Boolean(gameRef?.modules?.get?.(TOKEN_HUD_WILDCARD_ID)?.active);
}

/** Wildcard token paths use an asterisk in the texture path. */
export function isWildcardTokenSource(source) {
  return String(source ?? "").includes("*");
}

export function wildcardTokenSource(actor) {
  return String(actor?.prototypeToken?.texture?.src ?? "");
}

export function wildcardTokenDefault(actor) {
  return String(actor?.prototypeToken?.flags?.[TOKEN_HUD_WILDCARD_ID]?.default ?? "");
}

/**
 * Read all wildcard images for an actor. Requires the Token HUD Wildcard
 * module and a wildcard prototype token.
 */
export async function getWildcardTokenImages(actor, { gameRef = globalThis.game } = {}) {
  if (!tokenHudWildcardActive(gameRef)) return [];
  if (!isWildcardTokenSource(wildcardTokenSource(actor))) return [];
  if (typeof actor?.getTokenImages !== "function") return [];
  try {
    const images = await actor.getTokenImages();
    return [...new Set((images ?? []).map(image => String(image ?? "")).filter(Boolean))];
  } catch {
    return [];
  }
}

/** The image currently shown for a wildcard token: explicit default or first. */
export function displayedWildcardTokenImage(actor, images, fallback = "") {
  const preferred = wildcardTokenDefault(actor);
  if (preferred && images.includes(preferred)) return preferred;
  if (images.length) return images[0];
  return preferred || fallback;
}

/** Resolve the image used by the sheet token panel and action overlay. */
export function resolveDisplayTokenImage(actor, images = []) {
  const tokenSource = String(actor?.token?.texture?.src ?? "");
  if (tokenSource && !isWildcardTokenSource(tokenSource)) return tokenSource;
  const prototypeSource = wildcardTokenSource(actor);
  if (isWildcardTokenSource(prototypeSource)) {
    return displayedWildcardTokenImage(actor, images, actor?.img ?? "");
  }
  return prototypeSource || tokenSource || actor?.img || "";
}

/** Advance the wildcard default image by one, wrapping at either end. */
export async function cycleWildcardTokenImage(actor, direction, {
  images = null,
  gameRef = globalThis.game
} = {}) {
  const list = images ?? await getWildcardTokenImages(actor, { gameRef });
  if (list.length < 2) return null;
  const current = wildcardTokenDefault(actor);
  const index = Math.max(0, list.indexOf(current));
  const step = Number(direction) < 0 ? -1 : 1;
  const next = list[(index + step + list.length) % list.length];
  await actor.update({
    [`prototypeToken.flags.${TOKEN_HUD_WILDCARD_ID}.default`]: next
  });
  return next;
}

/** Actor id used by placed tokens, including synthetic token actors. */
export function sceneActorId(actor) {
  return String(actor?.token?.actorId ?? actor?.id ?? "");
}

/** Token documents on the current scene that belong to the actor. */
export function sceneTokensForActor(actor, { scene = globalThis.canvas?.scene } = {}) {
  const actorId = sceneActorId(actor);
  if (!actorId) return [];
  return Array.from(scene?.tokens ?? []).filter(token => {
    return String(token?.actorId ?? "") === actorId;
  });
}

/**
 * Apply an image to every placed token of the actor on the current scene.
 * Only `texture.src` is changed; wildcard flags and all other token settings
 * are preserved.
 */
export async function applyTokenImageToScene(actor, image, {
  scene = globalThis.canvas?.scene
} = {}) {
  const src = String(image ?? "");
  if (!src) return 0;
  const tokens = sceneTokensForActor(actor, { scene });
  await Promise.all(tokens.map(token => token.update({ "texture.src": src })));
  return tokens.length;
}
