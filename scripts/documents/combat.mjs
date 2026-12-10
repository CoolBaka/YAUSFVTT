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

/**
 * Combat sorting with YAUS tie-breakers:
 * initiative, then AGI, then player characters before NPCs.
 */
export class YausCombat extends Combat {
  _sortCombatants(a, b) {
    const initiativeA = numericInitiative(a);
    const initiativeB = numericInitiative(b);
    if (initiativeA !== initiativeB) return initiativeB - initiativeA;

    const agilityA = agilityValue(a.actor);
    const agilityB = agilityValue(b.actor);
    if (agilityA !== agilityB) return agilityB - agilityA;

    const playerA = isPlayerCharacter(a.actor) ? 1 : 0;
    const playerB = isPlayerCharacter(b.actor) ? 1 : 0;
    if (playerA !== playerB) return playerB - playerA;

    return super._sortCombatants(a, b);
  }
}
