/** Stable row keys for the equipped panel. */
export function equippedRowTokens(attacks = [], equipment = []) {
  return [
    ...(attacks ?? []).map(attack => `attack:${attack.id}`),
    ...(equipment ?? [])
      .filter(item => item?.equipped)
      .map(item => `item:${item.id}`)
  ];
}

/** Keep stored order, drop stale keys, and append newly added rows. */
export function normalizeEquippedOrder(order, attacks = [], equipment = []) {
  const valid = equippedRowTokens(attacks, equipment);
  const validSet = new Set(valid);
  const next = [];
  const seen = new Set();
  for (const key of order ?? []) {
    const token = String(key ?? "");
    if (!validSet.has(token) || seen.has(token)) continue;
    seen.add(token);
    next.push(token);
  }
  for (const token of valid) {
    if (seen.has(token)) continue;
    seen.add(token);
    next.push(token);
  }
  return next;
}

/** Swap two equipped row keys, preserving all other positions. */
export function swapEquippedOrder(order, sourceKey, targetKey) {
  const sourceIndex = order.indexOf(sourceKey);
  const targetIndex = order.indexOf(targetKey);
  if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return null;
  const next = [...order];
  [next[sourceIndex], next[targetIndex]] = [next[targetIndex], next[sourceIndex]];
  return next;
}

/** Equipped attacks and weapons in combined display order. */
export function equippedAttackRows(
  attacks = [],
  equipment = [],
  order = [],
  { maxAttacks = Infinity } = {}
) {
  const attacksById = new Map((attacks ?? []).map(attack => [String(attack.id), attack]));
  const equipmentById = new Map((equipment ?? []).map(item => [String(item.id), item]));
  const rows = [];
  let attackCount = 0;
  for (const token of normalizeEquippedOrder(order, attacks, equipment)) {
    const [kind, id] = token.split(":");
    if (kind === "attack") {
      if (attackCount >= maxAttacks) continue;
      const attack = attacksById.get(id);
      if (!attack) continue;
      attackCount += 1;
      rows.push({ kind: "attack", id, name: attack.name });
      continue;
    }
    const item = equipmentById.get(id);
    if (!item?.equipped || item.type !== "weapon") continue;
    rows.push({ kind: "weapon", id, name: item.name });
  }
  return rows;
}
