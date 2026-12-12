const CUSTOM_SKILL_IDS = Object.freeze({
  fight: "default-hand-to-hand",
  melee: "default-melee",
  range: "default-shooting",
  def: "skill-custom-armor",
  hardness: "skill-custom-hardness",
  bow: "skill-custom-bow",
  control: "skill-custom-control"
});

function finite(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

/**
 * Resolve the legacy Simple Worldbuilding biography placeholders against a
 * YAUS actor system. The stored biography is left untouched; only the HTML
 * shown on the sheet is filled in.
 */
export function resolveBiographyPlaceholders(source, system = {}) {
  const text = String(source ?? "");
  if (!text.includes("{{@")) return text;

  const parameters = system.parameterValues ?? system.parameters ?? {};
  const healthMax = finite(system.resources?.health?.max);
  const stressMax = finite(system.resources?.stress?.max);
  const control = (system.customResources ?? []).find(resource => {
    return resource.id === "resource-control" || resource.name === "Контроль";
  });
  const controlMax = control?.max === null || control?.max === undefined
    ? finite(control?.value)
    : finite(control.max);
  const skills = new Map((system.skills ?? []).map(skill => [skill.id, finite(skill.level)]));
  const custom = Object.fromEntries(
    Object.entries(CUSTOM_SKILL_IDS).map(([key, id]) => [key, skills.get(id)])
  );
  for (const [id, level] of skills) {
    if (!id.startsWith("skill-custom-")) continue;
    custom[id.slice("skill-custom-".length)] = level;
  }

  const values = {
    brutal: finite(parameters.str),
    finesse: finite(parameters.agi),
    mind: finite(parameters.mind),
    soul: finite(parameters.will),
    hp_max: healthMax,
    mhp_max: stressMax,
    controlmax: controlMax,
    speed: finite(system.derived?.initiative),
    def: finite(system.derived?.defense),
    lwound: Math.floor(healthMax / 4),
    hwound: Math.floor(healthMax / 2)
  };

  return text.replace(/\{\{@(d|custom)\.([^\s{}]+)\}\}/g, (match, scope, key) => {
    const value = scope === "d" ? values[key] : custom[key];
    return value === undefined ? match : String(value);
  });
}
