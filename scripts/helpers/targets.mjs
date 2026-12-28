/** Resolve a target actor's Defense-like value for attack rolls. */
export function defenseValue(actor) {
  const candidates = [
    actor?.system?.derived?.defense,
    actor?.system?.resources?.defense?.total,
    actor?.system?.defense,
    actor?.system?.attributes?.ac?.value
  ];
  for (const candidate of candidates) {
    const value = Number(candidate);
    if (Number.isFinite(value)) return value;
  }
  return null;
}

/** Foundry's isSecret already accounts for the viewing user's permissions. */
export function canSeeBattlefieldToken(document) {
  return Boolean(document && (game.user.isGM || (!document.hidden && !document.isSecret)));
}

/** Currently targeted tokens, as data suitable for the roll service. */
export function userTargets() {
  if (typeof game === "undefined" || !game.user?.targets) return [];
  return Array.from(game.user.targets)
    .filter(token => canSeeBattlefieldToken(token.document))
    .map(token => ({
      tokenId: token.id,
      actor: token.actor ?? null,
      name: token.name ?? token.actor?.name ?? "",
      img: token.document?.texture?.src ?? token.actor?.img ?? "",
      defense: defenseValue(token.actor)
    }))
    .filter(target => Number.isFinite(target.defense));
}
