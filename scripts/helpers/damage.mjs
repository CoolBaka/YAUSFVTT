/** Expand bare dice terms such as `d12` into Foundry's `1d12` shorthand. */
export function normalizeDiceFormula(value) {
  const formula = String(value ?? "").trim();
  if (!formula) return "";
  return formula.replace(/(^|[^A-Za-z0-9])d(\d+)/gi, "$11d$2");
}
