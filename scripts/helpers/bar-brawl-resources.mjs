/** Map old custom-resource indexes to their new indexes by stable resource ID. */
export function resourceIndexMap(previousResources = [], nextResources = []) {
  const nextIndexById = new Map(
    Array.from(nextResources ?? []).map((resource, index) => [resource.id, index])
  );
  const map = new Map();
  Array.from(previousResources ?? []).forEach((resource, index) => {
    const nextIndex = nextIndexById.get(resource.id);
    if (nextIndex !== undefined) map.set(index, nextIndex);
  });
  return map;
}

/** Rewrite a `[system.]customResources.N[.value]` attribute for the new indexes. */
export function remapResourceAttribute(attribute, indexMap) {
  const match = /^(system\.)?customResources\.(\d+)(\.value)?$/.exec(String(attribute ?? ""));
  if (!match) return attribute;
  const nextIndex = indexMap.get(Number(match[2]));
  if (nextIndex === undefined) return "";
  return `${match[1] ?? ""}customResources.${nextIndex}${match[3] ?? ""}`;
}

/** Rewrite every bar in a Bar Brawl `resourceBars` map or array. */
export function remapBarMap(resourceBars, indexMap) {
  if (!resourceBars || typeof resourceBars !== "object") return null;
  if (Array.isArray(resourceBars)) {
    let changed = false;
    const next = resourceBars.map(bar => {
      if (!bar || typeof bar !== "object") return bar;
      const attribute = remapResourceAttribute(bar.attribute, indexMap);
      if (attribute !== bar.attribute) {
        changed = true;
        return { ...bar, attribute };
      }
      return bar;
    });
    return changed ? next : null;
  }
  let changed = false;
  const next = {};
  for (const [id, bar] of Object.entries(resourceBars)) {
    if (!bar || typeof bar !== "object") {
      next[id] = bar;
      continue;
    }
    const attribute = remapResourceAttribute(bar.attribute, indexMap);
    if (attribute !== bar.attribute) {
      next[id] = { ...bar, attribute };
      changed = true;
    } else {
      next[id] = bar;
    }
  }
  return changed ? next : null;
}
