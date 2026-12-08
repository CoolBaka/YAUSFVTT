import { SYSTEM_ID } from "../config.mjs";
import { DIFFICULTY_PRESETS } from "../rules/dice.mjs";
import { getParameterDefinitions, getDifficultyPresets } from "../settings.mjs";
import { parameterLabel, parameterAbbreviation } from "../helpers/parameters.mjs";
import { executeRoll } from "../services/rolls.mjs";
import { notifyError } from "../services/actor-state.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Roll dialog with a live formula preview. Skills and parameters are both
 * selectable, so any skill can be used with any parameter.
 */
export class YausRollDialog extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor({ actor, skillId = "", parameterId = "" } = {}) {
    super();
    this.actor = actor;
    this.initialSkillId = skillId;
    this.initialParameterId = parameterId;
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
    const parameters = definitions.map(definition => ({
      id: definition.id,
      label: parameterLabel(definition),
      abbreviation: parameterAbbreviation(definition),
      value: Number(this.actor.system.parameters?.[definition.id] ?? 0),
      selected: definition.id === this.initialParameterId
    }));
    if (!parameters.some(parameter => parameter.selected)) {
      parameters[0].selected = true;
    }
    const skills = (this.actor.system.skills ?? []).map(skill => ({
      id: skill.id,
      name: skill.name,
      level: skill.level,
      label: `${skill.name} (${skill.level})`,
      selected: skill.id === this.initialSkillId
    }));
    const difficultyValues = getDifficultyPresets();
    const difficultyButtons = [
      {
        id: "none",
        value: "none",
        label: game.i18n.localize("YAUS.Roll.NoDifficulty"),
        selected: false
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
        selected: true
      }
    ];

    return {
      ...context,
      actor: this.actor,
      parameters,
      skills,
      hasSkills: skills.length > 0,
      difficultyButtons,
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
        roll: game.i18n.localize("YAUS.Roll.Roll"),
        cancel: game.i18n.localize("YAUS.Common.Cancel")
      }
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    if (!this.form) return;
    this.form.addEventListener("input", this._updatePreview.bind(this));
    this.form.addEventListener("change", this._updatePreview.bind(this));
    this.form.addEventListener("change", this._updateDifficultyVisibility.bind(this));
    this._updatePreview();
    this._updateDifficultyVisibility();
  }

  _updateDifficultyVisibility() {
    if (!this.form) return;
    const mode = this.form.elements.namedItem("difficultyMode")?.value ?? "custom";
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
    const parameterValue = Number(this.actor.system.parameters?.[parameterId] ?? 0);
    const skill = skillId ? (this.actor.system.skills ?? []).find(entry => entry.id === skillId) : null;
    const skillLevel = Number(skill?.level ?? 0);
    const skillName = skill?.name ?? game.i18n.localize("YAUS.Roll.NoSkill");

    const parts = [
      "2d6",
      `${parameterValue} ${definition ? parameterAbbreviation(definition) : ""}`.trim(),
      `${skillLevel} ${skillName}`.trim()
    ];
    if (modifier) parts.push(`${modifier > 0 ? "+" : "−"}${Math.abs(modifier)}`);
    const fixed = parameterValue + skillLevel + modifier;
    preview.textContent = `${parts.join(" + ").replaceAll("+ −", "−")} = 2d6 + ${fixed}`;
  }

  static async _onSubmit(event, form, formData) {
    const data = formData.object;
    const mode = String(data.difficultyMode ?? "custom");
    let difficulty = null;
    if (mode === "custom") {
      difficulty = Number(data.customDifficulty);
    } else if (mode !== "none") {
      difficulty = Number(mode);
    }

    try {
      await executeRoll(this.actor, {
        parameterId: String(data.parameterId ?? ""),
        skillId: data.skillId ? String(data.skillId) : null,
        modifier: Number(data.modifier ?? 0),
        difficulty
      });
      await this.close();
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onCancel() {
    await this.close();
  }
}
