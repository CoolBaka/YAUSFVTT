import { effectiveSkillLevelWithLimits, normalizeEffects } from "./effects.mjs";

/**
 * Built-in default skills. `nameKey` is only used when the setting is first
 * created so the initial list follows the current language.
 */
const DEFAULT_DEFINITIONS = Object.freeze([
  {
    id: "default-acrobatics",
    name: "Acrobatics",
    nameKey: "YAUS.DefaultSkills.acrobatics",
    professional: false,
    weaponDefault: "dodge",
    description: "",
    effects: []
  },
  {
    id: "default-stealth",
    name: "Stealth",
    nameKey: "YAUS.DefaultSkills.stealth",
    professional: false,
    weaponDefault: "",
    description: "",
    effects: []
  },
  {
    id: "default-endurance",
    name: "Endurance",
    nameKey: "YAUS.DefaultSkills.endurance",
    professional: false,
    weaponDefault: "",
    description: "",
    effects: [
      { category: "stat", target: "stat.healthMax", value: 1, perLevel: true }
    ]
  },
  {
    id: "default-hand-to-hand",
    name: "Hand-to-Hand",
    nameKey: "YAUS.DefaultSkills.handToHand",
    professional: false,
    weaponDefault: "fists",
    description: "",
    effects: []
  },
  {
    id: "default-melee",
    name: "Melee",
    nameKey: "YAUS.DefaultSkills.melee",
    professional: false,
    weaponDefault: "melee",
    description: "",
    effects: []
  },
  {
    id: "default-shooting",
    name: "Shooting",
    nameKey: "YAUS.DefaultSkills.shooting",
    professional: true,
    weaponDefault: "ranged",
    description: "",
    effects: []
  }
]);

function localizedName(definition) {
  if (typeof game === "undefined" || !game.i18n?.localize) return definition.name;
  return game.i18n.localize(definition.nameKey);
}

function resolveName(raw) {
  const stored = String(raw?.name ?? "").trim();
  const key = String(raw?.nameKey ?? "").trim();
  const candidate = stored.startsWith("YAUS.") ? stored : key;
  if (!candidate) return stored;
  if (typeof game === "undefined" || !game.i18n?.localize) return stored || candidate;
  const localized = game.i18n.localize(candidate);
  if (localized !== candidate) return localized;
  const suffix = candidate.split(".").at(-1) ?? "";
  return suffix
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, letter => letter.toUpperCase());
}

/** Fresh default skill definitions for a new world. */
export function defaultSkillDefinitions() {
  return DEFAULT_DEFINITIONS.map(definition => ({
    id: definition.id,
    name: localizedName(definition),
    professional: definition.professional,
    weaponDefault: definition.weaponDefault,
    description: definition.description,
    effects: normalizeEffects(definition.effects)
  }));
}

function inferWeaponDefault(raw, id, name) {
  if (raw.weaponDefault !== undefined) {
    return ["melee", "ranged", "fists", "dodge"].includes(raw.weaponDefault)
      ? raw.weaponDefault
      : "";
  }
  if (id === "default-melee" || name.toLowerCase() === "melee") return "melee";
  if (id === "default-shooting" || ["shooting", "guns"].includes(name.toLowerCase())) {
    return "ranged";
  }
  if (id === "default-hand-to-hand"
    || ["hand-to-hand", "hand to hand"].includes(name.toLowerCase())) {
    return "fists";
  }
  if (id === "default-acrobatics" || name.toLowerCase() === "acrobatics") {
    return "dodge";
  }
  if (id === "default-dodge" || name.toLowerCase() === "dodge") return "dodge";
  return "";
}

/** @returns {object[]} Safe, unique default skill definitions. */
export function normalizeDefaultSkills(source) {
  if (!Array.isArray(source)) return defaultSkillDefinitions();
  const seen = new Set();
  const usedWeaponDefaults = new Set();
  const skills = [];
  for (const raw of source) {
    if (!raw || typeof raw !== "object") continue;
    const id = typeof raw.id === "string" ? raw.id.trim() : "";
    const name = String(raw.name ?? "").trim();
    const hasName = Boolean(name || String(raw.nameKey ?? "").trim());
    if (!id || !hasName || seen.has(id)) continue;
    seen.add(id);
    const resolvedName = resolveName(raw);
    let weaponDefault = inferWeaponDefault(raw, id, resolvedName);
    if (weaponDefault && usedWeaponDefaults.has(weaponDefault)) weaponDefault = "";
    if (weaponDefault) usedWeaponDefaults.add(weaponDefault);
    skills.push({
      id,
      name: resolvedName,
      professional: Boolean(raw.professional),
      weaponDefault,
      description: String(raw.description ?? ""),
      effects: normalizeEffects(raw.effects)
    });
  }
  return skills;
}

/** Give Acrobatics the Dodge default in worlds saved before it was built in. */
export function applyAcrobaticsDodgeDefault(definitions) {
  const skills = Array.isArray(definitions) ? definitions : [];
  if (skills.some(skill => skill.weaponDefault === "dodge")) return skills;
  const acrobatics = skills.find(skill =>
    skill.id === "default-acrobatics" && !skill.weaponDefault
  );
  if (!acrobatics) return skills;
  return skills.map(skill =>
    skill === acrobatics ? { ...skill, weaponDefault: "dodge" } : skill
  );
}

/** Materialize the default list as actor skill entries. */
export function actorSkillsFromDefaults(definitions) {
  return (definitions ?? []).map(definition => ({
    id: definition.id,
    name: definition.name,
    level: 0,
    professional: Boolean(definition.professional),
    description: String(definition.description ?? ""),
    effects: normalizeEffects(definition.effects),
    default: true
  }));
}

/** Find the actor skill designated for a weapon-default category. */
export function weaponDefaultSkill(skills, defaults, category) {
  const definition = (defaults ?? []).find(skill => skill.weaponDefault === category);
  if (!definition) return null;
  const list = skills ?? [];
  return list.find(skill => skill.id === definition.id)
    ?? list.find(skill => {
      return String(skill.name ?? "").toLowerCase() === definition.name.toLowerCase();
    })
    ?? null;
}

/** The Defense bonus granted by the Dodge status and designated Dodge skill. */
export function dodgingDefenseBonus(dodging, skills, defaults, skillEffects = null) {
  if (!dodging) return 0;
  const skill = weaponDefaultSkill(skills, defaults, "dodge");
  if (!skill) return 0;
  return effectiveSkillLevelWithLimits(skill, skillEffects);
}

/** Default skills that are absent from an actor, matching by ID or name. */
export function missingDefaultSkills(existingSkills, defaults) {
  const skills = Array.isArray(existingSkills) ? existingSkills : [];
  const ids = new Set(skills.map(skill => String(skill?.id ?? "")));
  const names = new Set(
    skills
      .map(skill => String(skill?.name ?? "").trim().toLowerCase())
      .filter(Boolean)
  );
  return (defaults ?? []).filter(definition => {
    const id = String(definition?.id ?? "");
    const name = String(definition?.name ?? "").trim().toLowerCase();
    if (!id && !name) return false;
    return !ids.has(id) && !names.has(name);
  });
}
