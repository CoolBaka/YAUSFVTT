import {
  getDefaultSkills,
  getFistsDamageFormula,
  getItemTypeIcons,
  getParameterDefinitions
} from "../settings.mjs";
import { parameterAbbreviation, parameterLabel } from "./parameters.mjs";
import { findResource, resourceUseText } from "./resources.mjs";
import { itemRangeConfig } from "./range.mjs";
import { normalizeCriticalConfig } from "./critical.mjs";

export function itemTypeIcon(type, icons = getItemTypeIcons()) {
  return icons[type] ?? icons.misc;
}

export function itemTypeLabel(type) {
  return game.i18n.localize(`YAUS.ItemType.${type}`);
}

function signed(value) {
  const number = Number(value) || 0;
  if (number > 0) return `+${number}`;
  if (number < 0) return `−${Math.abs(number)}`;
  return "0";
}

function findDefaultSkill(actor, ids, names) {
  const skills = actor.system.skills ?? [];
  return skills.find(skill => ids.includes(skill.id))
    ?? skills.find(skill => names.some(name => skill.name.toLowerCase() === name.toLowerCase()))
    ?? null;
}

function findWeaponDefaultSkill(actor, category) {
  const definition = getDefaultSkills().find(skill => skill.weaponDefault === category);
  if (!definition) return null;
  return findDefaultSkill(actor, [definition.id], [definition.name]);
}

/**
 * Resolve the parameter, skill, and weapon bonus used by a weapon attack.
 * Returns null for non-weapons.
 */
export function weaponAttackData(item, actor) {
  if (item?.type !== "weapon") return null;
  const definitions = getParameterDefinitions();
  let parameterId = definitions[0]?.id ?? "agi";
  let skill = null;

  switch (item.weaponType) {
    case "meleeStr":
      parameterId = "str";
      skill = findWeaponDefaultSkill(actor, "melee");
      break;
    case "rangedAgi":
      parameterId = "agi";
      skill = findWeaponDefaultSkill(actor, "ranged");
      break;
    case "rangedStr":
      parameterId = "str";
      skill = findWeaponDefaultSkill(actor, "ranged");
      break;
    case "special":
      parameterId = definitions.some(definition => definition.id === item.specialParameter)
        ? item.specialParameter
        : parameterId;
      skill = (actor.system.skills ?? []).find(entry => entry.id === item.specialSkill) ?? null;
      break;
    case "meleeAgi":
    default:
      parameterId = "agi";
      skill = findWeaponDefaultSkill(actor, "melee");
      break;
  }

  const definition = definitions.find(entry => entry.id === parameterId);
  if (!definition) return null;
  const bonus = Number(item.attackBonus) || 0;
  const parts = [
    parameterLabel(definition),
    skill ? `${skill.name} (${skill.level})` : game.i18n.localize("YAUS.Roll.NoSkill")
  ];
  if (bonus) parts.push(signed(bonus));

  const damage = String(item.damage ?? "").trim();
  const resource = findResource(actor.system.customResources ?? [], item.resourceId);
  const resourceCost = resource ? Math.max(0, Number(item.resourceCost) || 0) : 0;

  return {
    parameterId,
    skillId: skill?.id ?? "",
    modifier: bonus,
    parameterLabel: parameterLabel(definition),
    parameterAbbreviation: parameterAbbreviation(definition),
    skillName: skill?.name ?? "",
    skillLevel: Number(skill?.level ?? 0),
    bonus,
    bonusText: signed(bonus),
    damage,
    damageText: damage,
    damageMode: "",
    resourceId: resource?.id ?? "",
    resourceCost,
    resourceText: resourceUseText(resource, resourceCost),
    weaponType: item.weaponType,
    melee: item.weaponType === "meleeAgi" || item.weaponType === "meleeStr",
    range: itemRangeConfig(item),
    crit: normalizeCriticalConfig({
      critEnabled: item.critEnabled,
      critMode: item.critMode,
      critEffects: item.critEffects,
      critDamage: item.critDamage
    }),
    summary: parts.join(" + ")
  };
}

/**
 * The built-in Fists attack: any of AGI or STR plus Hand-to-Hand, with damage
 * equal to the parameter used for the attack plus the Hand-to-Hand level.
 */
export function fistsAttackData(actor) {
  const definitions = getParameterDefinitions();
  const definition = definitions.find(entry => entry.id === "agi") ?? definitions[0];
  if (!definition) return null;
  const defaultFists = getDefaultSkills().find(skill => skill.weaponDefault === "fists") ?? null;
  const skill = defaultFists
    ? findDefaultSkill(actor, [defaultFists.id], [defaultFists.name])
    : findDefaultSkill(
      actor,
      ["default-hand-to-hand"],
      ["Hand-to-Hand", "Hand to Hand"]
    );
  const attackParameters = ["agi", "str"]
    .map(id => definitions.find(entry => entry.id === id))
    .filter(Boolean);
  const parameterText = (attackParameters.length ? attackParameters : [definition])
    .map(parameterAbbreviation)
    .join(" / ");
  const skillText = skill?.name ?? game.i18n.localize("YAUS.Roll.NoSkill");
  const parts = [
    parameterText,
    skill ? `${skill.name} (${skill.level})` : game.i18n.localize("YAUS.Roll.NoSkill")
  ];
  return {
    parameterId: definition.id,
    skillId: skill?.id ?? "",
    modifier: 0,
    parameterLabel: parameterLabel(definition),
    parameterAbbreviation: parameterAbbreviation(definition),
    skillName: skill?.name ?? "",
    skillLevel: Number(skill?.level ?? 0),
    bonus: 0,
    bonusText: signed(0),
    damage: "",
    damageText: getFistsDamageFormula(),
    damageMode: "fists",
    weaponType: "fists",
    melee: true,
    summary: parts.join(" + ")
  };
}

/** Attack data for a custom (equipment-free) special attack. */
export function customAttackData(attack, actor) {
  return weaponAttackData({
    ...attack,
    type: "weapon",
    weaponType: "special"
  }, actor);
}
