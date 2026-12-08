import { SYSTEM_ID } from "../config.mjs";
import { baseParameterCount } from "../rules/parameters.mjs";
import { getNpcPoolOffsets } from "../settings.mjs";
import {
  createParameter,
  removeParameter,
  saveGeneralSettings,
  settingsSnapshot,
  updateParameter
} from "../services/parameter-admin.mjs";
import { notifyError } from "../services/actor-state.mjs";
import { fontOptionsContext } from "../helpers/theme.mjs";
import { parameterAbbreviation, parameterLabel } from "../helpers/parameters.mjs";
import { confirmDelete, openParameterDialog } from "./form-dialogs.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class YausSettingsApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "yaus-settings",
    tag: "form",
    classes: ["yaus", "settings-app"],
    position: { width: 760, height: "auto" },
    window: {
      title: "YAUS.Settings.Title",
      resizable: true
    },
    form: {
      handler: YausSettingsApp._onSubmit,
      submitOnChange: false,
      closeOnSubmit: false
    },
    actions: {
      addParameter: YausSettingsApp._onAddParameter,
      editParameter: YausSettingsApp._onEditParameter,
      removeParameter: YausSettingsApp._onRemoveParameter
    }
  };

  static PARTS = {
    form: {
      template: `systems/${SYSTEM_ID}/templates/apps/settings.hbs`
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const snapshot = settingsSnapshot();
    const offsets = getNpcPoolOffsets();
    const baseCount = baseParameterCount(snapshot.definitions);
    const parameters = snapshot.definitions.map(definition => ({
      id: definition.id,
      kind: definition.kind,
      isBase: definition.kind === "base",
      label: parameterLabel(definition),
      abbreviation: parameterAbbreviation(definition),
      max: definition.max,
      excludeFromNpc: definition.excludeFromNpc,
      kindLabel: game.i18n.localize(`YAUS.ParameterKind.${definition.kind}`)
    }));

    return {
      ...context,
      ...snapshot,
      parameters,
      baseCount,
      npcTotals: {
        weak: baseCount + offsets.weak,
        normal: baseCount + offsets.normal,
        strong: baseCount + offsets.strong
      },
      multiplierOptions: [1, 2, 3].map(value => ({
        value,
        selected: snapshot.advancementMultiplier === value,
        label: game.i18n.format("YAUS.Settings.Multiplier.xN", { multiplier: value })
      })),
      fonts: fontOptionsContext(snapshot.font),
      labels: {
        title: game.i18n.localize("YAUS.Settings.Title"),
        general: game.i18n.localize("YAUS.Settings.General"),
        parameters: game.i18n.localize("YAUS.Settings.ParameterDefinitions.Name"),
        parametersHint: game.i18n.localize("YAUS.Settings.ParameterDefinitions.Hint"),
        addParameter: game.i18n.localize("YAUS.Settings.AddParameter"),
        edit: game.i18n.localize("YAUS.Common.Edit"),
        remove: game.i18n.localize("YAUS.Common.Delete"),
        kind: game.i18n.localize("YAUS.Settings.Table.Kind"),
        name: game.i18n.localize("YAUS.Settings.Table.Name"),
        abbreviation: game.i18n.localize("YAUS.Settings.Table.Abbreviation"),
        max: game.i18n.localize("YAUS.Settings.Table.Max"),
        npc: game.i18n.localize("YAUS.Settings.Table.Npc"),
        multiplier: game.i18n.localize("YAUS.Settings.AdvancementMultiplier.Name"),
        multiplierHint: game.i18n.localize("YAUS.Settings.AdvancementMultiplier.Hint"),
        npcPools: game.i18n.localize("YAUS.Settings.NpcOffsets.Name"),
        npcPoolsHint: game.i18n.localize("YAUS.Settings.NpcOffsets.Hint"),
        weak: game.i18n.localize("YAUS.Npc.weak"),
        normal: game.i18n.localize("YAUS.Npc.normal"),
        strong: game.i18n.localize("YAUS.Npc.strong"),
        computed: game.i18n.localize("YAUS.Settings.ComputedTotal"),
        defenseBase: game.i18n.localize("YAUS.Settings.DefenseBase.Name"),
        defenseBaseHint: game.i18n.localize("YAUS.Settings.DefenseBase.Hint"),
        startingParameterPoints: game.i18n.localize("YAUS.Settings.StartingParameterPoints.Name"),
        startingParameterPointsHint: game.i18n.localize("YAUS.Settings.StartingParameterPoints.Hint"),
        startingSkillPoints: game.i18n.localize("YAUS.Settings.StartingSkillPoints.Name"),
        startingSkillPointsHint: game.i18n.localize("YAUS.Settings.StartingSkillPoints.Hint"),
        difficultyPresets: game.i18n.localize("YAUS.Settings.DifficultyPresets.Name"),
        difficultyPresetsHint: game.i18n.localize("YAUS.Settings.DifficultyPresets.Hint"),
        difficultyEasy: game.i18n.localize("YAUS.Difficulty.easy"),
        difficultyMedium: game.i18n.localize("YAUS.Difficulty.medium"),
        difficultyHard: game.i18n.localize("YAUS.Difficulty.hard"),
        difficultyVeryHard: game.i18n.localize("YAUS.Difficulty.veryHard"),
        difficultyImpossible: game.i18n.localize("YAUS.Difficulty.impossible"),
        defaultTheme: game.i18n.localize("YAUS.Settings.DefaultTheme.Name"),
        defaultThemeHint: game.i18n.localize("YAUS.Settings.DefaultTheme.Hint"),
        font: game.i18n.localize("YAUS.Theme.Font"),
        textColor: game.i18n.localize("YAUS.Theme.TextColor"),
        backgroundColor: game.i18n.localize("YAUS.Theme.BackgroundColor"),
        save: game.i18n.localize("YAUS.Common.Save")
      }
    };
  }

  static async _onSubmit(event, form, formData) {
    const raw = formData.object;
    try {
      await saveGeneralSettings({
        advancementMultiplier: raw.advancementMultiplier,
        weak: raw.weak,
        normal: raw.normal,
        strong: raw.strong,
        defenseBase: raw.defenseBase,
        startingParameterPoints: raw.startingParameterPoints,
        startingSkillPoints: raw.startingSkillPoints,
        difficulties: {
          easy: raw.difficultyEasy,
          medium: raw.difficultyMedium,
          hard: raw.difficultyHard,
          veryHard: raw.difficultyVeryHard,
          impossible: raw.difficultyImpossible
        },
        font: raw.font,
        textColor: raw.textColor,
        backgroundColor: raw.backgroundColor
      });
      ui.notifications.info(game.i18n.localize("YAUS.Notifications.settingsSaved"));
      await this.render();
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onAddParameter() {
    try {
      const data = await openParameterDialog();
      if (!data) return;
      await createParameter(data);
      ui.notifications.info(game.i18n.localize("YAUS.Notifications.parameterAdded"));
      await this.render();
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onEditParameter(event, target) {
    try {
      const id = target.dataset.parameterId;
      const definition = settingsSnapshot().definitions.find(entry => entry.id === id);
      if (!definition) return;
      const data = await openParameterDialog(definition);
      if (!data) return;
      await updateParameter(id, data);
      ui.notifications.info(game.i18n.localize("YAUS.Notifications.parameterUpdated"));
      await this.render();
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onRemoveParameter(event, target) {
    try {
      const id = target.dataset.parameterId;
      const definition = settingsSnapshot().definitions.find(entry => entry.id === id);
      if (!definition || definition.kind === "base") return;
      const confirmed = await confirmDelete(
        game.i18n.localize("YAUS.Settings.RemoveParameter.Title"),
        game.i18n.format("YAUS.Settings.RemoveParameter.Message", {
          name: parameterLabel(definition)
        })
      );
      if (!confirmed) return;
      await removeParameter(id);
      ui.notifications.info(game.i18n.localize("YAUS.Notifications.parameterRemoved"));
      await this.render();
    } catch (error) {
      notifyError(error);
    }
  }
}
