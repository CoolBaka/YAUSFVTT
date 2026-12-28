import { SYSTEM_ID } from "../config.mjs";

export const DICE_SO_NICE_MODULE_ID = "dice-so-nice";
export const DICE_WAIT_QUERY = "yaus.awaitDice";

/*
 * Dice So Nice normally intercepts new messages with a rolls array.
 * Re-rolls update the card without adding rolls, so we play them explicitly.
 */

/**
 * Dice So Nice exposes its API as `game.dice3d` once it is ready. A missing
 * module or a disabled client returns null so callers can keep the normal
 * chat flow.
 */
export function getDiceSoNiceApi(gameRef = globalThis.game) {
  if (!gameRef) return null;
  const module = gameRef.modules?.get?.(DICE_SO_NICE_MODULE_ID);
  if (module && module.active === false) return null;
  const dice3d = gameRef.dice3d;
  return typeof dice3d?.showForRoll === "function"
    || typeof dice3d?.waitFor3DAnimationByMessageID === "function" ? dice3d : null;
}

export function diceSoNiceEnabled(gameRef = globalThis.game) {
  return Boolean(getDiceSoNiceApi(gameRef));
}

export function diceSoNiceWhisperUsers(whisper) {
  if (!Array.isArray(whisper) || whisper.length === 0) return null;
  return whisper.map(entry => entry?.id ?? entry);
}

/** Give several rolls a deterministic Dice So Nice animation order. */
export function orderDiceSoNiceRolls(rolls) {
  const ordered = (rolls ?? []).filter(Boolean);
  if (ordered.length < 2) return;
  ordered.forEach((roll, index) => {
    if (!roll.options) roll.options = {};
    roll.options.rollOrder = index + 1;
  });
}

// In DsN 6.4 immediate chat resolves both public promises on dispatch.
// Manual re-rolls on other clients also have no message completion event.
// A simultaneous roll can still be in the accumulator before idle() sees it.
async function waitForQueuedDice(api, gameRef, manualReplay = false) {
  const queue = api.queue;
  if (typeof queue?.idle !== "function") return;
  if (!manualReplay && !gameRef.settings?.get?.(DICE_SO_NICE_MODULE_ID, "immediatelyDisplayChatMessages")) return;
  const pending = queue.nextAnimation?._items?.at(-1);
  const deadline = Date.now() + 60000;
  while (pending && queue.nextAnimation?._items?.includes(pending)) {
    if (Date.now() >= deadline) throw new Error("Dice So Nice did not start its queued throw");
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  await queue.idle();
}

/** Wait for the native animation of a particular card on this client. */
export async function waitForDiceSoNiceMessage(message, api, gameRef = globalThis.game) {
  try {
    await api.waitFor3DAnimationByMessageID(message.id);
    await waitForQueuedDice(api, gameRef);
  } catch (error) {
    console.warn(`${SYSTEM_ID} | Dice So Nice animation failed`, error);
  }
}

/** Acknowledge local playback only. A viewer never applies another user's hit. */
export async function handleDiceWaitQuery({ messageId }, { user }) {
  const message = game.messages.get(messageId);
  const api = getDiceSoNiceApi();
  if (!api || document.hidden || !message?.isContentVisible) return;
  if (!user?.isGM && user?.id !== message.author?.id) return;
  if (message.flags?.[SYSTEM_ID]?.roll?.rerollState?.status === "rolling") {
    await waitForQueuedDice(api, game, true);
  } else if (typeof api.waitFor3DAnimationByMessageID === "function" && !api.messageHookDisabled) {
    await waitForDiceSoNiceMessage(message, api);
  }
}

/** Ask viewers after our dice land. A hidden tab or disconnected player must not stall combat. */
export async function waitForDiceViewers(message) {
  if (!game.user?.hasPermission?.("QUERY_USER") || !game.user.viewedScene) return;
  const recipients = diceSoNiceWhisperUsers(message.whisper);
  const viewers = game.users.filter(user => user.active && user.id !== game.user.id
    && user.viewedScene === game.user.viewedScene && (!recipients || recipients.includes(user.id)));
  await Promise.allSettled(viewers.map(async user =>
    user.query(DICE_WAIT_QUERY, { messageId: message.id }, { timeout: 8000 })
  ));
}

/**
 * Play one evaluated roll with Dice So Nice and resolve once the local
 * animation has finished. Resolves false when the module is unavailable, the
 * client chose not to show the dice, or the animation failed.
 */
export async function animateDiceSoNiceRoll(roll, {
  gameRef = globalThis.game,
  user = gameRef?.user,
  synchronize = true,
  whisper = null,
  blind = false,
  messageId = null,
  speaker = null,
  ghost = false,
  secret = false
} = {}) {
  const api = getDiceSoNiceApi(gameRef);
  if (typeof api?.showForRoll !== "function" || !roll || !user) return false;
  try {
    const shown = await api.showForRoll(
      roll,
      user,
      synchronize,
      diceSoNiceWhisperUsers(whisper),
      Boolean(blind),
      messageId ?? null,
      speaker ?? null,
      { ghost: Boolean(ghost), secret: Boolean(secret) }
    );
    if (shown !== false) await waitForQueuedDice(api, gameRef);
    return shown !== false;
  } catch (error) {
    console.warn(`${SYSTEM_ID} | Dice So Nice animation failed`, error);
    return false;
  }
}

/** Play several evaluated rolls one after another, waiting for each one. */
export async function animateDiceSoNiceRolls(rolls, options = {}) {
  let shown = false;
  for (const roll of rolls ?? []) {
    if (!roll) continue;
    if (await animateDiceSoNiceRoll(roll, options)) shown = true;
  }
  return shown;
}
