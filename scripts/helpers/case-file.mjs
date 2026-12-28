import { resolveFistsDamageFormula } from "../settings.mjs";
import { collectSkillEffectTotals, effectiveSkillLevel } from "../rules/effects.mjs";
import { customAttackData, fistsAttackData, weaponAttackData } from "./items.mjs";

/** Short, static attack preview. Situational modifiers still belong to the roll dialog. */
export function attackCaption(actor, attack, compact = false, skillEffects) {
  if (!attack) return "";
  const parameter = Number(actor.system.parameterValues?.[attack.parameterId]
    ?? actor.system.parameters?.[attack.parameterId]?.value
    ?? actor.system.parameters?.[attack.parameterId] ?? 0);
  const skill = attack.skillId && actor.system.skills?.find(entry => entry.id === attack.skillId);
  const skillLevel = skill
    ? effectiveSkillLevel(skill, skillEffects ?? collectSkillEffectTotals(actor.system))
    : attack.skillLevel;
  const base = parameter + skillLevel + attack.bonus;
  const damage = attack.damageMode === "fists"
    ? resolveFistsDamageFormula(attack.damageText, parameter, skillLevel)
    : attack.damageText;
  const resource = attack.resourceId
    ? actor.system.customResources?.find(entry => entry.id === attack.resourceId) : null;
  const cost = compact && resource && attack.resourceCost
    ? [attack.resourceCost, resource.name].join(" ") : attack.resourceText;
  return [
    Number.isFinite(base) ? `${base >= 0 ? "+" : ""}${base}` : "",
    compact && cost ? "" : damage,
    cost
  ].filter(Boolean).join(" · ");
}

export function overlayCaptions(actor, rows) {
  const attacks = actor.system.attacks ?? [];
  const equipment = actor.system.equipment ?? [];
  const skillEffects = collectSkillEffectTotals(actor.system);
  for (const row of rows) {
    const custom = row.kind === "attack";
    const source = (custom ? attacks : equipment).find(item => String(item.id) === row.id);
    if (!source) continue;
    const data = custom ? customAttackData(source, actor) : weaponAttackData(source, actor);
    row.caption = attackCaption(actor, data, true, skillEffects);
    row.icon = custom ? "fa-bolt" : "fa-sword";
  }
  return attackCaption(actor, fistsAttackData(actor), false, skillEffects);
}

/** The CSS scale is independent of the filled width. No ticks for unbounded or very large pools. */
export function meterStyle(value, max) {
  const count = Number(max);
  if (!Number.isFinite(count) || count <= 0) return "";
  const fill = Math.max(0, Math.min(1, (Number(value) || 0) / count));
  const step = Number.isInteger(count) && count <= 32 ? 100 / count : 100;
  return `--cf-fill:${fill * 100}%;--cf-step:${step}%;`;
}

export function fateMarks(value, max) {
  if (!Number.isInteger(max) || max <= 0 || max > 6) return null;
  return Array.from({ length: max }, (_, i) => i < value);
}
