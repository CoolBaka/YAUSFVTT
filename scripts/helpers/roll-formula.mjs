function signedTerm(value, label = "") {
  const sign = value < 0 ? "−" : "+";
  return `${sign} ${Math.abs(value)}${label ? " " + label : ""}`;
}

/** Keep signs on numeric terms, leaving player-defined names untouched. */
export function rollPreview({ parameterValue, parameterName, skillLevel, skillName, modifiers }) {
  const terms = [
    "2d6",
    signedTerm(parameterValue, parameterName),
    signedTerm(skillLevel, skillName),
    ...modifiers.filter(Boolean).map(value => signedTerm(value))
  ];
  const fixed = modifiers.reduce((sum, value) => sum + value, parameterValue + skillLevel);
  return `${terms.join(" ")} = 2d6 ${signedTerm(fixed)}`;
}

/** Only format the display copy. Foundry and rerolls need the original formula. */
export function damagePreview(formula) {
  return String(formula ?? "").replace(/\s*\+\s*[-−]\s*(?=\d)/g, " − ");
}
