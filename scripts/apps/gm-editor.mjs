import { SYSTEM_ID, MAX_SKILL_LEVEL } from "../config.mjs";
import { getParameterDefinitions } from "../settings.mjs";
import { parameterLabel, parameterAbbreviation } from "../helpers/parameters.mjs";
import { gmEditActor } from "../services/actor-advancement.mjs";
import { notifyError } from "../services/actor-state.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/** GM-only direct editor. Values bypass normal costs and caps by design. */
export class YausGmEditor extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor({ actor } = {}) {
    super();
    this.actor = actor;
  }

  static DEFAULT_OPTIONS = {
    id: "yaus-gm-editor",
    tag: "form",
    classes: ["yaus", "gm-editor"],
    position: { width: 620, height: "auto" },
    window: {
      title: "YAUS.GmEditor.Title",
      resizable: true
    },
    form: {
      handler: YausGmEditor._onSubmit,
      submitOnChange: false,
      closeOnSubmit: false
    },
    actions: {
      cancel: YausGmEditor._onCancel
    }
  };

  static PARTS = {
    form: {
      template: `systems/${SYSTEM_ID}/templates/apps/gm-editor.hbs`
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const definitions = getParameterDefinitions();
    const parameters = definitions.map(definition => ({
      id: definition.id,
      label: parameterLabel(definition),
      abbreviation: parameterAbbreviation(definition),
      value: Number(this.actor.system.parameters?.[definition.id] ?? 0)
    }));
    const skills = (this.actor.system.skills ?? []).map(skill => ({
      id: skill.id,
      name: skill.name,
      level: skill.level,
      professional: skill.professional
    }));
    return {
      ...context,
      actor: this.actor,
      parameters,
      skills,
      experience: this.actor.system.experience,
      parameterPoints: this.actor.system.creation.parameterPoints,
      skillPoints: this.actor.system.creation.skillPoints,
      isAdvancement: this.actor.system.creation.phase === "advancement",
      maxSkillLevel: MAX_SKILL_LEVEL,
      labels: {
        title: game.i18n.localize("YAUS.GmEditor.Title"),
        warning: game.i18n.localize("YAUS.GmEditor.Warning"),
        parameters: game.i18n.localize("YAUS.GmEditor.Parameters"),
        skills: game.i18n.localize("YAUS.GmEditor.Skills"),
        experience: game.i18n.localize("YAUS.GmEditor.Experience"),
        parameterPoints: game.i18n.localize("YAUS.GmEditor.ParameterPoints"),
        skillPoints: game.i18n.localize("YAUS.GmEditor.SkillPoints"),
        phase: game.i18n.localize("YAUS.GmEditor.Phase"),
        creation: game.i18n.localize("YAUS.Phase.creation"),
        advancement: game.i18n.localize("YAUS.Phase.advancement"),
        noSkills: game.i18n.localize("YAUS.GmEditor.NoSkills"),
        save: game.i18n.localize("YAUS.Common.Save"),
        cancel: game.i18n.localize("YAUS.Common.Cancel")
      }
    };
  }

  static async _onSubmit(event, form, formData) {
    const raw = formData.object;
    const parameters = {};
    for (const [key, value] of Object.entries(raw)) {
      if (key.startsWith("parameter_")) parameters[key.slice("parameter_".length)] = value;
    }
    const skills = {};
    for (const [key, value] of Object.entries(raw)) {
      if (key.startsWith("skill_")) skills[key.slice("skill_".length)] = value;
    }
    try {
      await gmEditActor(this.actor, {
        parameters,
        skills,
        experience: raw.experience,
        parameterPoints: raw.parameterPoints,
        skillPoints: raw.skillPoints,
        phase: raw.phase
      });
      await this.close();
      ui.notifications.info(game.i18n.localize("YAUS.Notifications.actorUpdated"));
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onCancel() {
    await this.close();
  }
}
