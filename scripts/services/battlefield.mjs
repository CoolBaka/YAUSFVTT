import {
  BATTLEFIELD_DISTANCE_FIELDS,
  BATTLEFIELD_FIELDS,
  BATTLEFIELD_FLAG,
  SYSTEM_ID
} from "../config.mjs";
import { YausRuleError } from "../rules/errors.mjs";
import { adjacentBattlefieldField } from "../rules/battlefield.mjs";
import {
  defaultBattlefieldState,
  findTokenBattlefieldField,
  getBattlefieldState
} from "../helpers/battlefield.mjs";
import { assertGM } from "./actor-state.mjs";

function battleTokens(scene, state) {
  const ids = new Set(
    BATTLEFIELD_DISTANCE_FIELDS.flatMap(field => state.slots[field] ?? [])
  );
  return [...ids]
    .map(id => scene.tokens.get(id))
    .filter(Boolean);
}

function tokenInitiative(token) {
  const actor = token?.actor;
  const value = Number(
    actor?.system?.derived?.initiative
    ?? actor?.system?.resources?.initiative?.total
    ?? 0
  );
  return Number.isFinite(value) ? value : 0;
}

function recordedCombat(state, scene) {
  const combat = state.combatId ? game.combats.get(state.combatId) : null;
  return combat && (!combat.scene || combat.scene.id === scene.id) ? combat : null;
}

function existingCombat(state, scene) {
  return recordedCombat(state, scene) ?? game.combats.find(entry => {
    return entry.active && entry.scene?.id === scene.id;
  }) ?? null;
}

async function ensureCombat(state, scene) {
  let combat = existingCombat(state, scene);
  if (!combat) {
    combat = await Combat.create({
      name: game.i18n.localize("YAUS.Battle.CombatName"),
      scene: scene.id,
      active: true
    });
    state.combatCreated = true;
  } else if (state.combatId !== combat.id) {
    state.combatCreated = false;
  }
  if (!combat.active) await combat.activate();
  if (!combat.started) await combat.startCombat();
  state.combatId = combat.id;
  return combat;
}

async function syncCombat(state, scene, {
  resetTokenIds = [],
  removedTokenIds = []
} = {}) {
  const desired = battleTokens(scene, state);
  const reset = new Set(resetTokenIds);
  const removed = new Set(removedTokenIds);
  let combat = existingCombat(state, scene);
  if (!combat && desired.length === 0) return null;
  if (!combat) combat = await ensureCombat(state, scene);
  if (desired.length > 0) {
    if (!combat.active) await combat.activate();
    if (!combat.started) await combat.startCombat();
  }
  // A replacement combat belongs to its creator, even if YAUS created the previous one.
  if (state.combatId !== combat.id) state.combatCreated = false;
  state.combatId = combat.id;

  const existingByToken = new Map(
    combat.combatants.map(combatant => [combatant.tokenId, combatant])
  );
  const createData = desired
    .filter(token => !existingByToken.has(token.id))
    .map(token => ({
      tokenId: token.id,
      sceneId: scene.id,
      actorId: token.actorId,
      hidden: token.hidden,
      initiative: tokenInitiative(token)
    }));
  if (createData.length) {
    const created = await combat.createEmbeddedDocuments("Combatant", createData);
    for (const combatant of created) existingByToken.set(combatant.tokenId, combatant);
  }

  const updates = [];
  for (const tokenId of reset) {
    const combatant = existingByToken.get(tokenId);
    if (!combatant) continue;
    const token = scene.tokens.get(tokenId);
    if (!token) continue;
    updates.push({ _id: combatant.id, initiative: tokenInitiative(token) });
  }
  if (updates.length) await combat.updateEmbeddedDocuments("Combatant", updates);

  const deleteIds = combat.combatants
    .filter(combatant => removed.has(combatant.tokenId))
    .map(combatant => combatant.id);
  if (deleteIds.length) await combat.deleteEmbeddedDocuments("Combatant", deleteIds);

  combat.setupTurns();
  return combat;
}

async function persist(state, scene) {
  await scene.setFlag(SYSTEM_ID, BATTLEFIELD_FLAG, state);
}

function initializeBattlefieldSlots(state, scene) {
  const occupied = new Set(
    BATTLEFIELD_DISTANCE_FIELDS.flatMap(field => state.slots[field] ?? [])
  );
  state.slots.notInBattle = scene.tokens.contents
    .filter(token => !token.hidden && !occupied.has(token.id))
    .map(token => token.id);
  state.initialized = true;
}

export async function startBattlefield(scene = canvas.scene) {
  assertGM();
  return runBattlefieldOperation(scene, async () => {
    const state = getBattlefieldState(scene);
    state.active = true;
    state.showAllNonce = Number(state.showAllNonce || 0) + 1;
    if (!state.initialized) initializeBattlefieldSlots(state, scene);
    await ensureCombat(state, scene);
    await syncCombat(state, scene);
    await persist(state, scene);
    return state;
  });
}

export async function showBattlefieldForAll(scene = canvas.scene) {
  assertGM();
  return runBattlefieldOperation(scene, async () => {
    const state = getBattlefieldState(scene);
    state.active = true;
    state.showAllNonce = Number(state.showAllNonce || 0) + 1;
    if (!state.initialized) initializeBattlefieldSlots(state, scene);
    await ensureCombat(state, scene);
    await syncCombat(state, scene);
    await persist(state, scene);
    return state;
  });
}

const battlefieldQueues = new Map();

function runBattlefieldOperation(scene, operation) {
  const key = scene?.id ?? "default";
  const previous = battlefieldQueues.get(key) ?? Promise.resolve();
  const run = previous.then(operation, operation);
  const tail = run.then(() => undefined, () => undefined);
  battlefieldQueues.set(key, tail);
  return run.finally(() => {
    if (battlefieldQueues.get(key) === tail) battlefieldQueues.delete(key);
  });
}

async function applyBattlefieldMoveUnlocked(scene, tokenIds = [], direction) {
  const ids = [...new Set(tokenIds)].filter(Boolean);
  let state = getBattlefieldState(scene);
  for (const tokenId of ids) {
    const currentField = findTokenBattlefieldField(state, tokenId);
    if (!currentField) continue;
    const nextField = adjacentBattlefieldField(currentField, direction);
    if (!nextField) continue;
    state = await placeTokensInBattlefieldUnlocked(scene, nextField, [tokenId]);
  }
  return state;
}

async function applyBattlefieldMove(scene, tokenIds = [], direction) {
  return runBattlefieldOperation(
    scene,
    () => applyBattlefieldMoveUnlocked(scene, tokenIds, direction)
  );
}

/** Move the player's own tokens and relay the scene-flag write through an active GM. */
export async function moveTokensInBattlefieldForUser(scene, tokenIds = [], direction) {
  if (!scene) return null;
  if (!["left", "right"].includes(direction)) {
    throw new YausRuleError("invalidBattlefieldMove");
  }
  const ids = [...new Set(tokenIds)].filter(Boolean);
  if (!ids.length) return getBattlefieldState(scene);
  if (game.user?.isGM) return applyBattlefieldMove(scene, ids, direction);

  const tokens = ids.map(id => scene.tokens.get(id)).filter(Boolean);
  if (!tokens.length) return getBattlefieldState(scene);
  if (tokens.some(token => !token.testUserPermission(game.user, "OWNER"))) {
    throw new YausRuleError("battlefieldMoveDenied");
  }
  const gm = game.users?.activeGM;
  if (!gm?.active) throw new YausRuleError("noActiveGM");
  try {
    return await gm.query("yaus.battlefieldMove", {
      sceneId: scene.id,
      tokenIds: tokens.map(token => token.id),
      direction
    }, { timeout: 10000 });
  } catch (error) {
    const reason = String(error?.message ?? "");
    if (["battlefieldMoveDenied", "noActiveGM", "invalidBattlefieldMove"].includes(reason)) {
      throw new YausRuleError(reason);
    }
    throw new YausRuleError("battlefieldMoveFailed", {
      error: reason || String(error)
    });
  }
}

/** GM query handler for player-owned battlefield movement. */
export async function handleBattlefieldMoveQuery(data = {}, { user } = {}) {
  const scene = game.scenes?.get?.(String(data.sceneId ?? ""));
  if (!scene) throw new YausRuleError("invalidBattlefieldMove");
  if (!["left", "right"].includes(data.direction)) {
    throw new YausRuleError("invalidBattlefieldMove");
  }
  const ids = [...new Set(Array.isArray(data.tokenIds) ? data.tokenIds : [])]
    .filter(Boolean);
  if (!ids.length) return getBattlefieldState(scene);
  const tokens = ids.map(id => scene.tokens.get(id)).filter(Boolean);
  if (!tokens.length) return getBattlefieldState(scene);
  if (!user) throw new YausRuleError("noPermission");
  if (!user.isGM && tokens.some(token => !token.testUserPermission(user, "OWNER"))) {
    throw new YausRuleError("battlefieldMoveDenied");
  }
  return applyBattlefieldMove(scene, tokens.map(token => token.id), data.direction);
}

export async function moveTokenInBattlefield(scene, tokenId, direction) {
  assertGM();
  return applyBattlefieldMove(scene, [tokenId], direction);
}

export async function stopBattlefield(scene = canvas.scene) {
  assertGM();
  return runBattlefieldOperation(scene, async () => {
    const state = getBattlefieldState(scene);
    const combat = state.combatCreated ? recordedCombat(state, scene) : null;
    const { position, showAllNonce } = state;
    Object.assign(state, defaultBattlefieldState(), { position, showAllNonce });
    await persist(state, scene);
    if (combat) await combat.delete();
    return state;
  });
}

export async function saveBattlefieldPosition(scene, position) {
  assertGM();
  return runBattlefieldOperation(scene, async () => {
    const state = getBattlefieldState(scene);
    state.position = {
      left: Number(position?.left) || 0,
      top: Number(position?.top) || 0
    };
    await persist(state, scene);
    return state;
  });
}

export async function setBattlefieldPinned(scene, pinned, {
  position = null,
  canvasPosition = null
} = {}) {
  assertGM();
  return runBattlefieldOperation(scene, async () => {
    const state = getBattlefieldState(scene);
    state.pinned = Boolean(pinned);
    if (pinned) {
      if (canvasPosition
        && Number.isFinite(Number(canvasPosition.x))
        && Number.isFinite(Number(canvasPosition.y))) {
        state.canvasPosition = {
          x: Number(canvasPosition.x),
          y: Number(canvasPosition.y)
        };
      }
      state.showAllNonce = Number(state.showAllNonce || 0) + 1;
    } else {
      state.canvasPosition = null;
      if (position
        && Number.isFinite(Number(position.left))
        && Number.isFinite(Number(position.top))) {
        state.position = {
          left: Number(position.left),
          top: Number(position.top)
        };
      }
    }
    await persist(state, scene);
    return state;
  });
}

export async function saveBattlefieldCanvasPosition(scene, position) {
  assertGM();
  return runBattlefieldOperation(scene, async () => {
    const state = getBattlefieldState(scene);
    if (!state.pinned) return state;
    state.canvasPosition = {
      x: Number(position?.x) || 0,
      y: Number(position?.y) || 0
    };
    await persist(state, scene);
    return state;
  });
}

export async function placeTokensInBattlefield(scene, field, tokenIds = []) {
  assertGM();
  return runBattlefieldOperation(
    scene,
    () => placeTokensInBattlefieldUnlocked(scene, field, tokenIds)
  );
}

async function placeTokensInBattlefieldUnlocked(scene, field, tokenIds = []) {
  if (!BATTLEFIELD_FIELDS.some(entry => entry.id === field)) {
    throw new YausRuleError("invalidBattlefieldField");
  }
  const state = getBattlefieldState(scene);
  const tokens = [...new Set(tokenIds)]
    .map(id => scene.tokens.get(id))
    .filter(Boolean);
  if (!tokens.length) return state;

  const tokenIdSet = new Set(tokens.map(token => token.id));
  const wasInBattle = new Set(
    BATTLEFIELD_DISTANCE_FIELDS.filter(distanceField => {
      return state.slots[distanceField].some(id => tokenIdSet.has(id));
    }).flatMap(distanceField => {
      return state.slots[distanceField].filter(id => tokenIdSet.has(id));
    })
  );

  for (const entry of BATTLEFIELD_FIELDS) {
    state.slots[entry.id] = state.slots[entry.id].filter(id => !tokenIdSet.has(id));
  }
  state.slots[field].push(...tokens.map(token => token.id));

  const isDistanceField = BATTLEFIELD_DISTANCE_FIELDS.includes(field);
  const enteringBattle = isDistanceField
    ? tokens.map(token => token.id).filter(id => !wasInBattle.has(id))
    : [];
  const leavingBattle = isDistanceField
    ? []
    : tokens.map(token => token.id).filter(id => wasInBattle.has(id));

  if (enteringBattle.length || leavingBattle.length) {
    await syncCombat(state, scene, {
      resetTokenIds: enteringBattle,
      removedTokenIds: leavingBattle
    });
  }
  await persist(state, scene);
  return state;
}

export async function removeTokensFromBattlefield(scene, tokenIds = []) {
  assertGM();
  return runBattlefieldOperation(
    scene,
    () => removeTokensFromBattlefieldUnlocked(scene, tokenIds)
  );
}

async function removeTokensFromBattlefieldUnlocked(scene, tokenIds = []) {
  const state = getBattlefieldState(scene);
  const removedIds = new Set(tokenIds);
  const removedFromBattle = new Set();
  for (const entry of BATTLEFIELD_FIELDS) {
    state.slots[entry.id] = state.slots[entry.id].filter(id => {
      if (!removedIds.has(id)) return true;
      if (BATTLEFIELD_DISTANCE_FIELDS.includes(entry.id)) removedFromBattle.add(id);
      return false;
    });
  }
  if (removedFromBattle.size) {
    await syncCombat(state, scene, {
      removedTokenIds: [...removedFromBattle]
    });
  }
  await persist(state, scene);
  return state;
}

/** Clean up tokens which were deleted from the scene. */
export async function forgetBattlefieldTokens(scene, tokenIds) {
  if (!game.user.isGM) return;
  await removeTokensFromBattlefield(scene, tokenIds);
}
