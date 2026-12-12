/** Swap two entries identified by ID, preserving the array immutably. */
export function swapEntriesById(entries, sourceId, targetId) {
  const sourceIndex = entries.findIndex(entry => entry?.id === sourceId);
  const targetIndex = entries.findIndex(entry => entry?.id === targetId);
  if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return null;
  const next = [...entries];
  [next[sourceIndex], next[targetIndex]] = [next[targetIndex], next[sourceIndex]];
  return next;
}
