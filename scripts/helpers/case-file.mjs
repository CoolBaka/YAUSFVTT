import { getInterfaceStyle, resolveFistsDamageFormula } from "../settings.mjs";
import { notifyError } from "../services/actor-state.mjs";
import { updateResource } from "../services/actor-content.mjs";
import { findResource, resourceMaxValue } from "./resources.mjs";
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

const MAX_VITAL_MARKS = 40;

// Give uncapped pools one empty point for adding a unit, without storing a maximum.
function customPointCount(value, max) {
  return max ?? Math.max(0, Number(value) || 0) + 1;
}

export function customMeterStyle(value, max) {
  return meterStyle(value, customPointCount(value, max));
}

function readMeter(actor, { vital, pointResource }) {
  if (pointResource) {
    const entry = findResource(actor.system.customResources, pointResource);
    if (!entry) return null;
    const limit = resourceMaxValue(entry, actor);
    return {
      name: entry.name, value: entry.value, limit,
      max: customPointCount(entry.value, limit)
    };
  }
  if (vital !== "health" && vital !== "stress") return null;
  const entry = actor.system.resources[vital];
  return {
    name: game.i18n.localize(vital === "health" ? "YAUS.Stats.HP" : "YAUS.Stats.Stress"),
    value: entry.value,
    max: actor.system.derived?.[`${vital}Max`] ?? entry.max
  };
}

/** Selecting the current point again clears that point, including the first one. */
export function vitalPointValue(current, max, point) {
  if (!Number.isSafeInteger(max) || !Number.isSafeInteger(point) || point < 1 || point > max) return null;
  return point === current ? point - 1 : point;
}

/** The sheet and overlay share point controls and retain their numeric inputs for keyboard edits. */
export function activateVitalMeters(root, actor, canEdit) {
  for (const track of root.querySelectorAll(".cf-meter[data-vital], .cf-meter[data-point-resource]")) {
    const { vital, pointResource } = track.dataset;
    const read = () => readMeter(actor, { vital, pointResource });
    const pool = read();
    if (!Number.isSafeInteger(pool?.max) || pool.max <= 0) continue;
    const { max, value, name: resource } = pool;
    const continuous = max > MAX_VITAL_MARKS;
    const buttons = Array.from({ length: continuous ? 1 : max }, (_, i) => {
      const point = i + 1;
      const button = document.createElement("button");
      button.type = "button";
      button.tabIndex = -1;
      button.className = "cf-point";
      if (!continuous) {
        button.dataset.point = String(point);
        button.classList.toggle("marked", point <= value);
      }
      button.title = continuous ? resource : game.i18n.format("YAUS.Interface.SetVital", {
        resource, value: vitalPointValue(value, max, point)
      });
      button.setAttribute("aria-label", button.title);
      button.addEventListener("click", async event => {
        if (!button.isConnected || !canEdit() || getInterfaceStyle() !== "caseFile") return;
        if (!game.user.isGM && (!actor.isOwner || actor.token?.hidden)) return;
        if (actor.token && actor.token.actor !== actor) return;
        const live = read();
        if (!live || max !== live.max || pool.limit !== live.limit) return;
        let selected = point;
        if (continuous) {
          const { left, width } = track.getBoundingClientRect();
          if (!width) return;
          selected = Math.max(1, Math.min(max, Math.floor((event.clientX - left) / width * max) + 1));
        }
        const next = vitalPointValue(live.value, max, selected);
        if (next === null) return;
        try {
          if (pointResource) await updateResource(actor, pointResource, { value: next });
          else await actor.update({ [`system.resources.${vital}.value`]: next });
        } catch (error) {
          notifyError(error);
        }
      });
      return button;
    });
    track.classList.toggle("continuous", continuous);
    track.classList.add("interactive");
    track.removeAttribute("aria-hidden");
    track.replaceChildren(...buttons);
  }
}
