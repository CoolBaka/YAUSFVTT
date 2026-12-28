import { SYSTEM_ID } from "../config.mjs";
import { damagePreview, rollPreview } from "../helpers/roll-formula.mjs";
import { DIFFICULTY_PRESETS } from "../rules/dice.mjs";
import {
  getParameterDefinitions,
  getDifficultyPresets,
  getFistsDamageFormula,
  resolveFistsDamageFormula
} from "../settings.mjs";
import { parameterLabel, parameterAbbreviation } from "../helpers/parameters.mjs";
import { resourceOptions } from "../helpers/resources.mjs";
import {
  actorFatePenalty,
  actorStressState
} from "../helpers/actor-conditions.mjs";
import {
  collectEffectTotals,
  collectSkillEffectTotals,
  effectiveSkillLevel
} from "../rules/effects.mjs";
import {
  actorTokenId,
  battlefieldTargetRanges
} from "../helpers/battlefield.mjs";
import {
  defaultRangeBand,
  isRangeDisabled,
  rangeBandLabel,
  rangeModifierFor,
  rangeOptions,
  signedNumber
} from "../helpers/range.mjs";
import { canSeeBattlefieldToken, userTargets } from "../helpers/targets.mjs";
import {
  isPhaseClockActive,
  normalizeTimeChange
} from "../helpers/phase-clock.mjs";
import { normalizeCriticalConfig } from "../helpers/critical.mjs";
import { executeRoll } from "../services/rolls.mjs";
import { notifyError } from "../services/actor-state.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

function targetSignature(targets) {
  return JSON.stringify(targets.map(t => [t.tokenId, t.actor?.uuid, t.name, t.defense, t.distance]));
}

function canStillRoll(actor) {
  if (!game.user.isGM && !actor.isOwner) return false;
  if (!actor.token) return true;
  const token = canvas.scene?.tokens.get(actor.token.id);
  return canSeeBattlefieldToken(token) && token.actor === actor;
}

/**
 * Roll dialog with a live formula preview. Skills and parameters are both
 * selectable, so any skill can be used with any parameter.
 */
export class YausRollDialog extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor({
    actor,
    skillId = "",
    parameterId = "",
    modifier = 0,
    damageFormula = "",
    damageMode = "",
    parameterIds = null,
    resourceId = "",
    resourceCost = 0,
    useResource = false,
    range = null,
    distance = "",
    melee = false,
    attack = false,
    attackName = "",
    crit = null
  } = {}) {
    super();
    this.actor = actor;
    this.initialSkillId = skillId;
    this.initialParameterId = parameterId;
    this.initialModifier = Number(modifier) || 0;
    this.damageFormula = String(damageFormula ?? "").trim();
    this.damageMode = String(damageMode ?? "");
    this.parameterIds = Array.isArray(parameterIds) ? parameterIds : null;
    this.initialResourceId = String(resourceId ?? "");
    this.initialResourceCost = Math.max(0, Number(resourceCost) || 0);
    this.initialUseResource = Boolean(useResource);
    this.range = range ?? null;
    this.initialDistance = String(distance ?? "");
    this.isMelee = Boolean(melee);
    this.isAttack = Boolean(attack);
    this.attackName = String(attackName ?? "").trim();
    this.crit = normalizeCriticalConfig(crit);
  }

  static DEFAULT_OPTIONS = {
    id: "yaus-roll-dialog",
    tag: "form",
    classes: ["yaus", "roll-dialog"],
    position: { width: 460, height: "auto" },
    window: {
      title: "YAUS.Roll.Title",
      resizable: false
    },
    form: {
      handler: YausRollDialog._onSubmit,
      submitOnChange: false,
      closeOnSubmit: false
    },
    actions: {
      cancel: YausRollDialog._onCancel
    }
  };

  static PARTS = {
    form: {
      template: `systems/${SYSTEM_ID}/templates/apps/roll-dialog.hbs`
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const definitions = getParameterDefinitions();
    const filtered = this.parameterIds
      ? definitions.filter(definition => this.parameterIds.includes(definition.id))
      : definitions;
    const available = filtered.length ? filtered : definitions;
    const effectiveParameters = this.actor.system.parameterValues ?? {};
    const parameters = available.map(definition => ({
      id: definition.id,
      label: parameterLabel(definition),
      abbreviation: parameterAbbreviation(definition),
      value: Number(effectiveParameters[definition.id] ?? this.actor.system.parameters?.[definition.id] ?? 0),
      selected: definition.id === this.initialParameterId
    }));
    if (!parameters.some(parameter => parameter.selected)) {
      parameters[0].selected = true;
    }
    const skillEffects = collectSkillEffectTotals({
      skills: this.actor.system.skills ?? [],
      features: this.actor.system.features ?? [],
      equipment: this.actor.system.equipment ?? []
    });
    const skills = (this.actor.system.skills ?? []).map(skill => {
      const level = effectiveSkillLevel(skill, skillEffects);
      return {
        id: skill.id,
        name: skill.name,
        level,
        baseLevel: skill.level,
        label: `${skill.name} (${level})`,
        selected: skill.id === this.initialSkillId
      };
    });
    const resources = resourceOptions(this.actor.system.customResources ?? [], this.actor).map(resource => ({
      ...resource,
      selected: resource.id === this.initialResourceId
    }));
    if (this.initialUseResource && !resources.some(resource => resource.selected) && resources.length) {
      resources[0].selected = true;
    }
    const useResource = this.initialUseResource && resources.length > 0;
    const attackTargets = this._attackTargets();
    const autoRange = attackTargets.length && attackTargets.every(target => target.distance)
      ? attackTargets[0].distance
      : null;
    const configuredDefault = this.range?.enabled
      ? (this.range.defaultRange ?? "normal")
      : "";
    const selectedDistance = autoRange || this.initialDistance || configuredDefault || defaultRangeBand(this.range);
    const rangeLocked = Boolean(autoRange);
    const attackTargetsWithRanges = attackTargets.map(target => {
      const distance = target.distance || selectedDistance;
      return {
        ...target,
        distance,
        rangeLabel: target.rangeLabel || rangeBandLabel(distance)
      };
    });
    const effectiveDistances = attackTargetsWithRanges
      .map(target => target.distance)
      .filter(Boolean);
    const multiRange = new Set(effectiveDistances).size > 1;
    const distanceOptions = rangeOptions(this.range, selectedDistance);
    const selectedRangeOption = distanceOptions.find(option => option.selected);
    const rangeModifier = multiRange ? 0 : rangeModifierFor(this.range, selectedDistance);
    const checkedDistances = effectiveDistances.length ? effectiveDistances : [selectedDistance];
    const disabledRanges = checkedDistances.filter(distance => isRangeDisabled(this.range, distance));
    const rangeDisabledWarning = disabledRanges.length > 0;
    const rangeDisabled = disabledRanges.length > 0
      && disabledRanges.length === checkedDistances.length;
    const disabledRange = disabledRanges[0] ?? null;
    let rangeHint = "";
    if (multiRange) {
      rangeHint = game.i18n.localize("YAUS.Roll.MultiRangeHint");
    } else if (rangeLocked) {
      rangeHint = game.i18n.format("YAUS.Roll.RangeBattlefieldHint", {
        range: selectedRangeOption?.label ?? ""
      });
    }
    const multiRangeLabel = game.i18n.localize("YAUS.Roll.MultiRange");
    const meleeWarning = this.isMelee
      && attackTargets.some(target => target.distance && target.distance !== "cqb");
    const canChangeTime = !this.isAttack && isPhaseClockActive();
    const difficultyValues = getDifficultyPresets();
    const difficultyButtons = [
      {
        id: "none",
        value: "none",
        label: game.i18n.localize("YAUS.Roll.NoDifficulty"),
        selected: true
      },
      ...DIFFICULTY_PRESETS.map(preset => ({
        id: preset.id,
        value: String(difficultyValues[preset.id]),
        label: `${game.i18n.localize(`YAUS.Difficulty.${preset.id}`)} (${difficultyValues[preset.id]})`,
        selected: false
      })),
      {
        id: "custom",
        value: "custom",
        label: game.i18n.localize("YAUS.Roll.Custom"),
        selected: false
      }
    ];

    return {
      ...context,
      actor: this.actor,
      attackName: this.attackName,
      parameters,
      skills,
      hasSkills: skills.length > 0,
      resources,
      hasResources: resources.length > 0,
      useResource,
      resourceCost: this.initialResourceCost > 0 ? this.initialResourceCost : 1,
      canChangeTime,
      changeTime: false,
      timeTrigger: "any",
      timeDirection: "advance",
      timePhases: 1,
      modifier: this.initialModifier,
      difficultyButtons,
      hasDamage: Boolean(this.damageFormula) || this.damageMode === "fists",
      damageFormula: this.damageFormula,
      additionalDamage: "",
      damageMode: this.damageMode,
      isAttack: this.isAttack,
      targetSignature: targetSignature(attackTargets),
      attackTargets: attackTargetsWithRanges,
      hasAttackTargets: attackTargetsWithRanges.length > 0,
      range: this.range,
      distanceOptions,
      selectedDistance,
      selectedRangeLabel: selectedRangeOption?.label ?? "",
      rangeLocked,
      rangeLockedLabel: multiRange ? multiRangeLabel : (selectedRangeOption?.label ?? ""),
      multiRange,
      multiRangeLabel,
      disabledRangeLabel: disabledRange ? rangeBandLabel(disabledRange) : "",
      rangeHint,
      rangeModifier,
      rangeModifierText: multiRange ? "—" : signedNumber(rangeModifier),
      rangeDisabled,
      rangeDisabledWarning,
      meleeWarning,
      dodgingWarning: this.isAttack && Boolean(this.actor.system?.dodging)
        ? game.i18n.localize("YAUS.Roll.DodgingWarning")
        : "",
      labels: {
        title: game.i18n.localize("YAUS.Roll.Title"),
        parameter: game.i18n.localize("YAUS.Roll.Parameter"),
        skill: game.i18n.localize("YAUS.Roll.Skill"),
        noSkill: game.i18n.localize("YAUS.Roll.NoSkill"),
        modifier: game.i18n.localize("YAUS.Roll.Modifier"),
        modifierHint: game.i18n.localize("YAUS.Roll.ModifierHint"),
        difficulty: game.i18n.localize("YAUS.Roll.Difficulty"),
        noDifficulty: game.i18n.localize("YAUS.Roll.NoDifficulty"),
        custom: game.i18n.localize("YAUS.Roll.Custom"),
        customDifficulty: game.i18n.localize("YAUS.Roll.CustomDifficulty"),
        formula: game.i18n.localize("YAUS.Roll.Formula"),
        damage: game.i18n.localize("YAUS.Roll.Damage"),
        additionalDamage: game.i18n.localize("YAUS.Roll.AdditionalDamage"),
        additionalDamageHint: game.i18n.localize("YAUS.Roll.AdditionalDamageHint"),
        useResource: game.i18n.localize("YAUS.Roll.UseResource"),
        changeTime: game.i18n.localize("YAUS.Roll.ChangeTime"),
        timeOnResult: game.i18n.localize("YAUS.Roll.TimeOnResult"),
        timeAny: game.i18n.localize("YAUS.Roll.TimeAny"),
        timeFail: game.i18n.localize("YAUS.Roll.TimeFail"),
        timeSuccess: game.i18n.localize("YAUS.Roll.TimeSuccess"),
        timeAdvance: game.i18n.localize("YAUS.Roll.TimeAdvance"),
        timeRevert: game.i18n.localize("YAUS.Roll.TimeRevert"),
        timeDirection: game.i18n.localize("YAUS.Roll.TimeDirection"),
        timeBy: game.i18n.localize("YAUS.Roll.TimeBy"),
        timePhases: game.i18n.localize("YAUS.Roll.TimePhases"),
        timeHint: game.i18n.localize("YAUS.Roll.TimeHint"),
        resource: game.i18n.localize("YAUS.Roll.Resource"),
        resourceCost: game.i18n.localize("YAUS.Roll.ResourceCost"),
        resourceHint: game.i18n.localize("YAUS.Roll.ResourceHint"),
        noResource: game.i18n.localize("YAUS.Roll.NoResource"),
        range: game.i18n.localize("YAUS.Roll.Range"),
        rangeModifier: game.i18n.localize("YAUS.Roll.RangeModifier"),
        rangeDisabled: game.i18n.localize("YAUS.Roll.RangeDisabled"),
        multiRange: game.i18n.localize("YAUS.Roll.MultiRange"),
        multiRangeHint: game.i18n.localize("YAUS.Roll.MultiRangeHint"),
        notInCqbWarning: game.i18n.localize("YAUS.Roll.NotInCqbWarning"),
        targets: game.i18n.localize("YAUS.Roll.Targets"),
        noTargets: game.i18n.localize("YAUS.Roll.NoTargets"),
        defense: game.i18n.localize("YAUS.Roll.Defense"),
        roll: game.i18n.localize("YAUS.Roll.Roll"),
        cancel: game.i18n.localize("YAUS.Common.Cancel")
      }
    };
  }

  _attackTargets() {
    if (!this.isAttack) return [];
    return battlefieldTargetRanges(
      actorTokenId(this.actor),
      userTargets()
    ).map(target => ({
      ...target,
      rangeLabel: target.distance
        ? game.i18n.localize(`YAUS.Range.${target.distance}`)
        : ""
    }));
  }

  /** Update live targeting without losing a player’s partially entered roll. */
  static refreshTargets() {
    for (const app of foundry.applications.instances.values()) {
      if (!(app instanceof YausRollDialog) || !app.rendered || app._submitting) continue;
      if (!canStillRoll(app.actor)) {
        void app.close();
        continue;
      }
      if (app.isAttack && app._targetSignature !== targetSignature(app._attackTargets())) {
        app._refreshAttack();
      }
    }
  }

  _refreshAttack() {
    if (!this.form || this._refreshingAttack) return;
    this._refreshingAttack = true;
    const signature = targetSignature(this._attackTargets());
    const fields = Array.from(this.form.elements)
      .filter(el => el.name && el.type !== "hidden")
      .map(el => ({ name: el.name, value: el.value, checked: el.checked }));
    void this.render({ attackFields: fields }).catch(notifyError).finally(() => {
      this._refreshingAttack = false;
      if (this.rendered && signature !== targetSignature(this._attackTargets())) {
        this._refreshAttack();
      }
    });
  }

  _onRender(context, options) {
    super._onRender(context, options);
    if (!this.form) return;
    this._targetSignature = context.targetSignature;
    for (const field of options.attackFields ?? []) {
      const el = this.form.elements.namedItem(field.name);
      if (!el || el.type === "hidden") continue;
      if (el.type === "checkbox") el.checked = field.checked;
      else if (!el.options || Array.from(el.options).some(o => o.value === field.value)) {
        el.value = field.value;
      }
    }
    this.form.addEventListener("input", this._updatePreview.bind(this));
    this.form.addEventListener("change", this._updatePreview.bind(this));
    this.form.addEventListener("change", this._updateDifficultyVisibility.bind(this));
    this.form.addEventListener("change", this._updateResourceVisibility.bind(this));
    this.form.addEventListener("change", this._updateTimeVisibility.bind(this));
    this.form.addEventListener("change", this._updateRangeState.bind(this));
    this._updatePreview();
    this._updateDifficultyVisibility();
    this._updateResourceVisibility();
    this._updateTimeVisibility();
    this._updateRangeState();
  }

  _updateRangeState() {
    if (!this.form || !this.isAttack) return;
    const distance = this.form.elements.namedItem("distance")?.value;
    const targets = this._attackTargets();
    const distances = targets.length
      ? targets.map(target => target.distance || distance)
      : [distance];
    const multiRange = new Set(distances.filter(Boolean)).size > 1;
    const disabledRanges = distances.filter(entry => isRangeDisabled(this.range, entry));
    const disabled = disabledRanges.length > 0 && disabledRanges.length === distances.length;
    const warning = this.element?.querySelector("[data-range-warning]");
    if (warning) warning.hidden = disabledRanges.length === 0;
    const submit = this.form.querySelector("button[type='submit']");
    if (submit) submit.disabled = disabled || Boolean(this._submitting);
    const modifier = this.element?.querySelector(".range-modifier-value");
    if (modifier) {
      modifier.textContent = multiRange
        ? "—"
        : signedNumber(rangeModifierFor(this.range, distances[0] ?? distance));
    }
    this._updatePreview();
  }

  _updateResourceVisibility() {
    if (!this.form) return;
    const checkbox = this.form.elements.namedItem("useResource");
    const details = this.element?.querySelector("[data-resource-details]");
    if (checkbox && details) details.hidden = !checkbox.checked;
  }

  _updateTimeVisibility() {
    if (!this.form) return;
    const checkbox = this.form.elements.namedItem("changeTime");
    const details = this.element?.querySelector("[data-time-details]");
    if (checkbox && details) details.hidden = !checkbox.checked;
  }

  _updateDifficultyVisibility() {
    if (!this.form || this.isAttack) return;
    const mode = this.form.elements.namedItem("difficultyMode")?.value ?? "none";
    const custom = this.element?.querySelector("[data-custom-difficulty]");
    if (custom) custom.hidden = mode !== "custom";
  }

  _updatePreview() {
    const preview = this.element?.querySelector(".roll-preview-value");
    if (!preview || !this.form) return;
    const parameterId = this.form.elements.namedItem("parameterId")?.value;
    const skillId = this.form.elements.namedItem("skillId")?.value;
    const modifier = Number(this.form.elements.namedItem("modifier")?.value || 0);
    const definition = getParameterDefinitions().find(entry => entry.id === parameterId);
    const parameterValue = Number(
      this.actor.system.parameterValues?.[parameterId]
      ?? this.actor.system.parameters?.[parameterId]
      ?? 0
    );
    const skill = skillId ? (this.actor.system.skills ?? []).find(entry => entry.id === skillId) : null;
    const skillEffects = collectSkillEffectTotals({
      skills: this.actor.system.skills ?? [],
      features: this.actor.system.features ?? [],
      equipment: this.actor.system.equipment ?? []
    });
    const skillLevel = skill ? effectiveSkillLevel(skill, skillEffects) : 0;
    const skillName = skill?.name ?? game.i18n.localize("YAUS.Roll.NoSkill");
    const fallbackDistance = this.form.elements.namedItem("distance")?.value;
    const targets = this.isAttack ? this._attackTargets() : [];
    const distances = targets.length
      ? targets.map(target => target.distance || fallbackDistance)
      : [fallbackDistance];
    const multiRange = new Set(distances.filter(Boolean)).size > 1;
    const rangeModifier = this.isAttack && !multiRange
      ? rangeModifierFor(this.range, distances[0] ?? fallbackDistance)
      : 0;
    const fatePenalty = actorFatePenalty(this.actor);
    const stress = actorStressState(this.actor);
    const stressPenalty = stress.warning.level === "none" ? 0 : stress.warning.penalty;
    const effectModifier = Number(
      collectEffectTotals({
        skills: this.actor.system.skills ?? [],
        features: this.actor.system.features ?? [],
        equipment: this.actor.system.equipment ?? []
      }).stats.rollResult ?? 0
    );

    preview.textContent = rollPreview({
      parameterValue,
      parameterName: definition ? parameterAbbreviation(definition) : "",
      skillLevel,
      skillName,
      modifiers: [modifier, fatePenalty, -stressPenalty, effectModifier, rangeModifier]
    });

    const damageField = this.element?.querySelector(".damage-preview-value");
    if (damageField) {
      const formula = this.damageMode === "fists"
        ? resolveFistsDamageFormula(getFistsDamageFormula(), parameterValue, skillLevel)
        : this.damageFormula;
      damageField.textContent = damagePreview(formula);
    }
  }

  static async _onSubmit(event, form, formData) {
    if (this._submitting) return;
    if (!canStillRoll(this.actor)) return this.close();
    if (this.isAttack && this._targetSignature !== undefined
      && this._targetSignature !== targetSignature(this._attackTargets())) {
      this._refreshAttack();
      return;
    }
    const data = formData.object;
    let difficulty = null;
    if (!this.isAttack) {
      const mode = String(data.difficultyMode ?? "none");
      if (mode === "custom") {
        difficulty = Number(data.customDifficulty);
      } else if (mode !== "none") {
        difficulty = Number(mode);
      }
    }
    const useResource = data.useResource === true
      || data.useResource === "true"
      || data.useResource === "on";
    const resourceId = useResource ? String(data.resourceId ?? "") : "";
    const resourceCost = useResource ? Number(data.resourceCost ?? 0) : 0;
    const changeTime = !this.isAttack && isPhaseClockActive() && (
      data.changeTime === true
      || data.changeTime === "true"
      || data.changeTime === "on"
    );
    const timeChange = changeTime
      ? normalizeTimeChange({
        trigger: data.timeTrigger,
        direction: data.timeDirection,
        phases: data.timePhases
      })
      : null;
    const distance = this.isAttack
      ? String(data.distance ?? (
        this.range?.enabled
          ? (this.range.defaultRange ?? "normal")
          : defaultRangeBand(this.range)
      ))
      : null;
    const targets = this.isAttack
      ? this._attackTargets().map(target => {
        const targetDistance = target.distance || distance;
        return {
          ...target,
          distance: targetDistance,
          rangeLabel: target.rangeLabel || rangeBandLabel(targetDistance),
          rangeModifier: rangeModifierFor(this.range, targetDistance),
          rangeDisabled: isRangeDisabled(this.range, targetDistance)
        };
      })
      : userTargets();
    if (this.isAttack && (targets.length
      ? targets.every(target => target.rangeDisabled)
      : isRangeDisabled(this.range, distance))) {
      this._updateRangeState();
      return;
    }
    const meleeWarning = this.isMelee
      && this.isAttack
      && targets.some(target => target.distance && target.distance !== "cqb");

    this._submitting = true;
    form.inert = true;
    // Keep the dice visible while awaiting the attack, and retain the form
    // values if validation fails or the player cancels dice fulfillment.
    const visibility = form.style.visibility;
    if (this.isAttack) form.style.visibility = "hidden";
    const submit = form.querySelector("button[type='submit']");
    if (submit) submit.disabled = true;
    try {
      await executeRoll(this.actor, {
        parameterId: String(data.parameterId ?? ""),
        skillId: data.skillId ? String(data.skillId) : null,
        modifier: Number(data.modifier ?? 0),
        difficulty,
        damageFormula: this.damageFormula,
        additionalDamage: this.isAttack ? String(data.additionalDamage ?? "").trim() : "",
        damageMode: this.damageMode,
        resourceId,
        resourceCost,
        timeChange,
        distance,
        range: this.range,
        meleeWarning,
        melee: this.isMelee,
        isAttack: this.isAttack,
        attackName: this.attackName,
        crit: this.crit,
        targets
      });
      await this.close();
    } catch (error) {
      notifyError(error);
    } finally {
      this._submitting = false;
      form.inert = false;
      form.style.visibility = visibility;
      if (submit) submit.disabled = false;
      if (this.rendered) this._updateRangeState();
    }
  }

  static async _onCancel() {
    await this.close();
  }
}
