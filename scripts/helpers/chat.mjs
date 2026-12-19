/**
 * Snapshot Foundry v14's selected audience before a roll or document update
 * can yield to another action. Re-rolls retain the original message's audience.
 */
export function actorChatData(actor) {
  return ChatMessage.applyMode({
    speaker: ChatMessage.getSpeaker({ actor }),
    style: CONST.CHAT_MESSAGE_STYLES.IC
  });
}
