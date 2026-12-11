import { SYSTEM_ID } from "../config.mjs";

export const DICE_SO_NICE_MODULE_ID = "dice-so-nice";

/*
 * Newly created roll messages do not need an explicit call: Dice So Nice
 * intercepts messages with a `rolls` array, hides the message, and reveals it
 * once every animation group has landed. The helpers below are for rolls that
 * are not posted as a new message, such as re-rolls that update an existing
 * card.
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
  return dice3d && typeof dice3d.showForRoll === "function" ? dice3d : null;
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
  if (!api || !roll || !user) return false;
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
