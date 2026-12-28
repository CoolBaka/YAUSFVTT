import { ACTOR_TYPES } from "../config.mjs";
import {
  getHighStressIcon,
  getHighStressIconEnabled
} from "../settings.mjs";
import { actorStressState } from "../helpers/actor-conditions.mjs";

const ICON_KEY = "tokenIconKey";
const HIGH_STRESS_KEY = "highStress";
const pendingSyncs = new Map();

function iconKey(effect) {
  return String(effect?.flags?.yaus?.[ICON_KEY] ?? "");
}

function activeEffectData({ key, name, img }) {
  const showIcon = globalThis.CONST?.ACTIVE_EFFECT_SHOW_ICON?.ALWAYS ?? 2;
  return {
    name,
    img,
    disabled: false,
    showIcon,
    flags: {
      yaus: {
        [ICON_KEY]: key
      }
    }
  };
}

export function desiredTokenIcons(actor) {
  const desired = new Map();
  for (const feature of actor.system?.features ?? []) {
    if (feature.kind !== "temporary" || !feature.icon) continue;
    const key = `feature:${feature.id}`;
    desired.set(key, activeEffectData({
      key,
      name: feature.name || game.i18n.localize("YAUS.Status.TemporaryFeature"),
      img: feature.icon
    }));
  }

  if (getHighStressIconEnabled()) {
    const stress = actorStressState(actor);
    if (stress.warning.level !== "none") {
      desired.set(HIGH_STRESS_KEY, activeEffectData({
        key: HIGH_STRESS_KEY,
        name: game.i18n.localize("YAUS.Status.HighStress"),
        img: getHighStressIcon()
      }));
    }
  }

  if (actor.system?.dodging) {
    desired.set("dodging", activeEffectData({
      key: "dodging",
      name: game.i18n.localize("YAUS.Status.Dodging"),
      img: "icons/svg/shield.svg"
    }));
  }
  return desired;
}

async function syncActorTokenIconsNow(actor) {
  const desired = desiredTokenIcons(actor);
  const existing = new Map();
  const stale = [];
  for (const effect of actor.effects ?? []) {
    const key = iconKey(effect);
    if (!key) continue;
    if (existing.has(key)) {
      stale.push(effect.id);
      continue;
    }
    existing.set(key, effect);
  }

  for (const [key, effect] of existing) {
    if (!desired.has(key)) stale.push(effect.id);
  }
  if (stale.length) {
    await actor.deleteEmbeddedDocuments("ActiveEffect", stale);
  }

  const updates = [];
  const creates = [];
  for (const [key, data] of desired) {
    const effect = existing.get(key);
    if (!effect) {
      creates.push(data);
      continue;
    }
    if (effect.name !== data.name || effect.img !== data.img) {
      updates.push({ _id: effect.id, ...data });
    }
  }
  if (updates.length) {
    await actor.updateEmbeddedDocuments("ActiveEffect", updates);
  }
  if (creates.length) {
    await actor.createEmbeddedDocuments("ActiveEffect", creates);
  }
}

/**
 * Synchronize temporary-feature and high-stress icons on an actor.
 * The icons use native ActiveEffect status display, so Foundry applies them to
 * every token on every scene without storing anything on the token documents.
 */
export function syncActorTokenIcons(actor) {
  if (!actor || !ACTOR_TYPES.includes(actor.type)) return Promise.resolve();
  if (!game.user?.isGM && !actor.isOwner) return Promise.resolve();
  // Every client receives the actor hook. Only one should write the shared ActiveEffects.
  const writer = game.users?.activeGM ?? game.users?.find(user =>
    user.active && actor.testUserPermission(user, "OWNER")
  );
  if (writer && writer.id !== game.user.id) return Promise.resolve();
  const previous = pendingSyncs.get(actor.id) ?? Promise.resolve();
  const next = previous
    .catch(() => {})
    .then(() => syncActorTokenIconsNow(actor))
    .catch(error => {
      console.error("YAUS | Failed to sync token status icons", error);
    });
  pendingSyncs.set(actor.id, next);
  return next.finally(() => {
    if (pendingSyncs.get(actor.id) === next) pendingSyncs.delete(actor.id);
  });
}

/** Synchronize every YAUS actor after load or after a global icon change. */
export async function syncAllActorTokenIcons() {
  for (const actor of game.actors ?? []) {
    if (!ACTOR_TYPES.includes(actor.type)) continue;
    await syncActorTokenIcons(actor);
  }
}
