function numericInitiative(combatant) {
  const raw = combatant?.initiative;
  if (raw === null || raw === undefined || raw === "") return -Infinity;
  const value = Number(raw);
  return Number.isFinite(value) ? value : -Infinity;
}

function agilityValue(actor) {
  const effective = Number(actor?.system?.parameterValues?.agi);
  if (Number.isFinite(effective)) return effective;
  const raw = Number(actor?.system?.parameters?.agi);
  return Number.isFinite(raw) ? raw : 0;
}

function isPlayerCharacter(actor) {
  return actor?.type === "character";
}

// Random Foundry combatant IDs supply a shared draw for tied PCs.
// Never roll inside a comparator: every client must keep the same turn order.
export class YausCombat extends Combat {
  _sortCombatants(a, b) {
    const initiativeA = numericInitiative(a);
    const initiativeB = numericInitiative(b);
    if (initiativeA !== initiativeB) return initiativeB - initiativeA;

    const playerA = isPlayerCharacter(a.actor);
    const playerB = isPlayerCharacter(b.actor);
    if (playerA !== playerB) return playerA ? -1 : 1;
    if (playerA) {
      const difference = agilityValue(b.actor) - agilityValue(a.actor);
      if (difference) return difference;
      if (a.id && b.id && a.id !== b.id) return a.id < b.id ? -1 : 1;
    }
    return super._sortCombatants(a, b);
  }
}
