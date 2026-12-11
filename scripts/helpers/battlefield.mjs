import {
  BATTLEFIELD_DISTANCE_FIELDS,
  BATTLEFIELD_FIELDS,
  BATTLEFIELD_FLAG,
  SYSTEM_ID
} from "../config.mjs";
import { distanceBandBetweenZones } from "../rules/battlefield.mjs";

export function defaultBattlefieldSlots() {
  return Object.fromEntries(BATTLEFIELD_FIELDS.map(field => [field.id, []]));
}

export function defaultBattlefieldState() {
  return {
    active: false,
    initialized: false,
    showAllNonce: 0,
    combatId: null,
    combatCreated: false,
    position: null,
    pinned: false,
    canvasPosition: null,
    slots: defaultBattlefieldSlots()
  };
}

export function normalizeBattlefieldState(raw) {
  const state = defaultBattlefieldState();
  if (!raw || typeof raw !== "object") return state;
  state.active = Boolean(raw.active);
  state.initialized = Boolean(raw.initialized);
  const showAllNonce = Number(raw.showAllNonce);
  state.showAllNonce = Number.isInteger(showAllNonce) && showAllNonce >= 0 ? showAllNonce : 0;
  state.combatId = typeof raw.combatId === "string" ? raw.combatId : null;
  state.combatCreated = raw.combatCreated === true;
  state.pinned = raw.pinned === true;
  if (raw.position && Number.isFinite(Number(raw.position.left)) && Number.isFinite(Number(raw.position.top))) {
    state.position = {
      left: Number(raw.position.left),
      top: Number(raw.position.top)
    };
  }
  if (raw.canvasPosition
    && Number.isFinite(Number(raw.canvasPosition.x))
    && Number.isFinite(Number(raw.canvasPosition.y))) {
    state.canvasPosition = {
      x: Number(raw.canvasPosition.x),
      y: Number(raw.canvasPosition.y)
    };
  }
  const seen = new Set();
  for (const field of BATTLEFIELD_FIELDS) {
    const ids = Array.isArray(raw.slots?.[field.id]) ? raw.slots[field.id] : [];
    state.slots[field.id] = ids.filter(id => {
      if (typeof id !== "string" || !id || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }
  return state;
}

export function getBattlefieldState(scene = canvas?.scene) {
  if (!scene) return defaultBattlefieldState();
  return normalizeBattlefieldState(scene.getFlag(SYSTEM_ID, BATTLEFIELD_FLAG));
}

export function findTokenBattlefieldField(state, tokenId) {
  if (!state || !tokenId) return null;
  for (const field of BATTLEFIELD_FIELDS) {
    if (state.slots?.[field.id]?.includes(tokenId)) return field.id;
  }
  return null;
}

/** @returns {string|null} Distance band between two battlefield token IDs. */
export function battlefieldDistanceBetweenTokens(state, attackerTokenId, targetTokenId) {
  const attackerField = findTokenBattlefieldField(state, attackerTokenId);
  const targetField = findTokenBattlefieldField(state, targetTokenId);
  if (!attackerField || !targetField) return null;
  return distanceBandBetweenZones(attackerField, targetField);
}

/** Token ID for an actor, preferring its linked token and then a controlled token. */
export function actorTokenId(actor) {
  if (!actor || !canvas?.tokens) return null;
  if (actor.token?.id) return actor.token.id;
  const controlled = canvas.tokens.controlled.find(token => token.actor?.id === actor.id);
  if (controlled) return controlled.id;
  return canvas.tokens.placeables.find(token => token.actor?.id === actor.id)?.id ?? null;
}

export function isBattlefieldDistanceField(fieldId) {
  return BATTLEFIELD_DISTANCE_FIELDS.includes(fieldId);
}

/** Compute battlefield distances for a set of targets. */
export function battlefieldTargetRanges(attackerTokenId, targets, scene = canvas?.scene) {
  const state = getBattlefieldState(scene);
  return targets.map(target => {
    const distance = battlefieldDistanceBetweenTokens(
      state,
      attackerTokenId,
      target.tokenId
    );
    return { ...target, distance };
  });
}
