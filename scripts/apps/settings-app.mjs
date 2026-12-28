import { ITEM_ICON_OPTIONS, ITEM_TYPES, MAX_BORDER_WIDTH, SYSTEM_ID } from "../config.mjs";
import { baseParameterCount } from "../rules/parameters.mjs";
import {
  getActionOverlayTheme, getChatTheme, getColorThemePreset, getDefaultSkills,
  getDefaultTheme, getDialogTheme, getInterfaceStyle, getNpcPoolOffsets
} from "../settings.mjs";
import {
  createParameter,
  removeParameter,
  saveBaseNpcAttackSettings,
  saveGeneralSettings,
  settingsSnapshot,
  updateParameter
} from "../services/parameter-admin.mjs";
import { applyBaseNpcAttackToAll } from "../services/npc-attacks.mjs";
import {
  addMissingDefaultSkillsToActors,
  createDefaultSkill,
  removeDefaultSkill,
  renameDefaultSkillsOnActors,
  updateDefaultSkill,
  updateDefaultSkillWeaponDefault
} from "../services/skill-admin.mjs";
import { notifyError } from "../services/actor-state.mjs";
import { forceInheritTokenNames } from "../services/token-names.mjs";
import { fontOptionsContext, applyGlobalAppearance } from "../helpers/theme.mjs";
import { actionOverlay } from "./action-overlay.mjs";
import {
  COLOR_THEME_PRESETS,
  colorThemePresetOptions
} from "../helpers/color-presets.mjs";
import { summarizeEffects } from "../helpers/effects.mjs";
import { parameterAbbreviation, parameterLabel } from "../helpers/parameters.mjs";
import { confirmDelete, openParameterDialog, openSkillDialog } from "./form-dialogs.mjs";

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
      removeParameter: YausSettingsApp._onRemoveParameter,
      addDefaultSkill: YausSettingsApp._onAddDefaultSkill,
      editDefaultSkill: YausSettingsApp._onEditDefaultSkill,
      removeDefaultSkill: YausSettingsApp._onRemoveDefaultSkill,
      addMissingSkillsToNpcs: YausSettingsApp._onAddMissingSkillsToNpcs,
      addMissingSkillsToCharacters: YausSettingsApp._onAddMissingSkillsToCharacters,
      renameDefaultSkillsOnActors: YausSettingsApp._onRenameDefaultSkillsOnActors,
      forceInheritNpcTokenNames: YausSettingsApp._onForceInheritNpcTokenNames,
      forceInheritCharacterTokenNames: YausSettingsApp._onForceInheritCharacterTokenNames,
      applyBaseNpcAttack: YausSettingsApp._onApplyBaseNpcAttack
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
      max: definition.kind === "base"
        ? snapshot.parameterLimit
        : Math.min(definition.max, snapshot.parameterLimit),
      excludeFromNpc: definition.excludeFromNpc,
      kindLabel: game.i18n.localize(`YAUS.ParameterKind.${definition.kind}`)
    }));
    const defaultSkills = snapshot.defaultSkills.map(skill => ({
      ...skill,
      professionalLabel: skill.professional
        ? game.i18n.localize("YAUS.Skill.ProfessionalShort")
        : "",
      effectSummary: summarizeEffects(skill.effects, snapshot.definitions, null, snapshot.defaultSkills),
      weaponDefaultOptions: [
        { id: "", label: "-", selected: !skill.weaponDefault },
        {
          id: "ranged",
          label: game.i18n.localize("YAUS.Settings.DefaultSkills.Ranged"),
          selected: skill.weaponDefault === "ranged"
        },
        {
          id: "melee",
          label: game.i18n.localize("YAUS.Settings.DefaultSkills.Melee"),
          selected: skill.weaponDefault === "melee"
        },
        {
          id: "fists",
          label: game.i18n.localize("YAUS.Settings.DefaultSkills.Fists"),
          selected: skill.weaponDefault === "fists"
        },
        {
          id: "dodge",
          label: game.i18n.localize("YAUS.Settings.DefaultSkills.Dodge"),
          selected: skill.weaponDefault === "dodge"
        }
      ]
    }));
    const itemIconFields = ITEM_TYPES.map(type => ({
      type,
      name: `itemIcon${type[0].toUpperCase()}${type.slice(1)}`,
      label: game.i18n.localize(`YAUS.ItemType.${type}`),
      options: ITEM_ICON_OPTIONS[type].map(option => ({
        value: option.class,
        label: game.i18n.localize(option.labelKey),
        selected: snapshot.itemIcons[type] === option.class
      }))
    }));

    return {
      ...context,
      ...snapshot,
      parameters,
      defaultSkills,
      itemIconFields,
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
      skillsDisplayOptions: [
        {
          id: "default",
          label: game.i18n.localize("YAUS.Settings.SkillsDisplay.Default"),
          selected: snapshot.skillsDisplay === "default"
        },
        {
          id: "list",
          label: game.i18n.localize("YAUS.Settings.SkillsDisplay.List"),
          selected: snapshot.skillsDisplay === "list"
        }
      ],
      baseNpcAttackParameterOptions: snapshot.definitions.map(definition => ({
        id: definition.id,
        label: `${parameterLabel(definition)} (${parameterAbbreviation(definition)})`,
        selected: snapshot.baseNpcAttack.parameterId === definition.id
      })),
      baseNpcAttackSkillOptions: [
        {
          id: "",
          label: game.i18n.localize("YAUS.Common.None"),
          selected: !snapshot.baseNpcAttack.skillId
        },
        ...snapshot.defaultSkills.map(skill => ({
          id: skill.id,
          label: skill.name,
          selected: snapshot.baseNpcAttack.skillId === skill.id
        }))
      ],
      maxBorderWidth: MAX_BORDER_WIDTH,
      fonts: fontOptionsContext(snapshot.font),
      chatFonts: fontOptionsContext(snapshot.chatTheme.font),
      caseFileSelected: getInterfaceStyle() === "caseFile",
      colorThemePresetOptions: colorThemePresetOptions(snapshot.colorThemePreset),
      injuryCheckModeOptions: [
        { id: "half", label: game.i18n.localize("YAUS.Settings.InjuryThreshold.Half") },
        { id: "quarter", label: game.i18n.localize("YAUS.Settings.InjuryThreshold.Quarter") },
        { id: "static", label: game.i18n.localize("YAUS.Settings.InjuryThreshold.StaticMode") }
      ].map(option => ({
        ...option,
        selected: snapshot.injuryCheckMode === option.id
      })),
      injuryThresholdModeOptions: [
        { id: "half", label: game.i18n.localize("YAUS.Settings.InjuryThreshold.Half") },
        { id: "quarter", label: game.i18n.localize("YAUS.Settings.InjuryThreshold.Quarter") },
        { id: "static", label: game.i18n.localize("YAUS.Settings.InjuryThreshold.StaticMode") }
      ].map(option => ({
        ...option,
        selected: snapshot.injuryThresholdMode === option.id
      })),
      stressThresholdModeOptions: [
        { id: "half", label: game.i18n.localize("YAUS.Settings.StressThreshold.Half") },
        { id: "threeQuarters", label: game.i18n.localize("YAUS.Settings.StressThreshold.ThreeQuarters") }
      ].map(option => ({
        ...option,
        selected: snapshot.stressThresholdMode === option.id
      })),
      fatePenaltyModeOptions: [
        { id: "always", label: game.i18n.localize("YAUS.Settings.FatePenalty.Always") },
        { id: "progressive", label: game.i18n.localize("YAUS.Settings.FatePenalty.Progressive") }
      ].map(option => ({
        ...option,
        selected: snapshot.fatePenaltyMode === option.id
      })),
      battlefieldModeOptions: [
        { id: "floating", label: game.i18n.localize("YAUS.Settings.Battlefield.Floating") },
        { id: "fixed", label: game.i18n.localize("YAUS.Settings.Battlefield.Fixed") }
      ].map(option => ({
        ...option,
        selected: snapshot.battlefieldMode === option.id
      })),
      labels: {
        title: game.i18n.localize("YAUS.Settings.Title"),
        general: game.i18n.localize("YAUS.Settings.General"),
        colorTheme: game.i18n.localize("YAUS.Settings.ColorTheme.Name"),
        colorThemeHint: game.i18n.localize("YAUS.Settings.ColorTheme.Hint"),
        colorThemePreset: game.i18n.localize("YAUS.Settings.ColorTheme.Preset"),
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
        skillsDisplay: game.i18n.localize("YAUS.Settings.SkillsDisplay.Name"),
        skillsDisplayHint: game.i18n.localize("YAUS.Settings.SkillsDisplay.Hint"),
        baseNpcAttack: game.i18n.localize("YAUS.Settings.BaseNpcAttack.Name"),
        baseNpcAttackHint: game.i18n.localize("YAUS.Settings.BaseNpcAttack.Hint"),
        baseNpcAttackName: game.i18n.localize("YAUS.Settings.BaseNpcAttack.AttackName"),
        baseNpcAttackParameter: game.i18n.localize("YAUS.ItemDialog.SpecialParameter"),
        baseNpcAttackSkill: game.i18n.localize("YAUS.ItemDialog.SpecialSkill"),
        baseNpcAttackDamage: game.i18n.localize("YAUS.ItemDialog.Damage"),
        applyBaseNpcAttack: game.i18n.localize("YAUS.Settings.BaseNpcAttack.Apply"),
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
        maxEquippedArmor: game.i18n.localize("YAUS.Settings.MaxEquippedArmor.Name"),
        maxEquippedArmorHint: game.i18n.localize("YAUS.Settings.MaxEquippedArmor.Hint"),
        parameterLimit: game.i18n.localize("YAUS.Settings.ParameterLimit.Name"),
        parameterLimitHint: game.i18n.localize("YAUS.Settings.ParameterLimit.Hint"),
        professionalSkillLimit: game.i18n.localize("YAUS.Settings.ProfessionalSkillLimit.Name"),
        professionalSkillLimitHint: game.i18n.localize("YAUS.Settings.ProfessionalSkillLimit.Hint"),
        injuryCheck: game.i18n.localize("YAUS.Settings.InjuryCheck.Name"),
        injuryCheckHint: game.i18n.localize("YAUS.Settings.InjuryCheck.Hint"),
        injuryThreshold: game.i18n.localize("YAUS.Settings.InjuryThreshold.Name"),
        injuryThresholdHint: game.i18n.localize("YAUS.Settings.InjuryThreshold.Hint"),
        injuryThresholdMode: game.i18n.localize("YAUS.Settings.InjuryThreshold.Mode"),
        injuryThresholdStatic: game.i18n.localize("YAUS.Settings.InjuryThreshold.Static"),
        stressThreshold: game.i18n.localize("YAUS.Settings.StressThreshold.Name"),
        stressThresholdHint: game.i18n.localize("YAUS.Settings.StressThreshold.Hint"),
        stressThresholdMode: game.i18n.localize("YAUS.Settings.StressThreshold.Mode"),
        stressPenalty: game.i18n.localize("YAUS.Settings.StressPenalty.Name"),
        stressPenaltyHint: game.i18n.localize("YAUS.Settings.StressPenalty.Hint"),
        fatePenalty: game.i18n.localize("YAUS.Settings.FatePenalty.Name"),
        fatePenaltyHint: game.i18n.localize("YAUS.Settings.FatePenalty.Hint"),
        fatePenaltyMode: game.i18n.localize("YAUS.Settings.FatePenalty.Mode"),
        highStressIconEnabled: game.i18n.localize("YAUS.Settings.HighStressIcon.Enabled"),
        highStressIconEnabledHint: game.i18n.localize("YAUS.Settings.HighStressIcon.EnabledHint"),
        highStressIcon: game.i18n.localize("YAUS.Settings.HighStressIcon.Icon"),
        highStressIconHint: game.i18n.localize("YAUS.Settings.HighStressIcon.IconHint"),
        selectIcon: game.i18n.localize("YAUS.Settings.SelectIcon"),
        battlefield: game.i18n.localize("YAUS.Settings.Battlefield.Name"),
        battlefieldHint: game.i18n.localize("YAUS.Settings.Battlefield.Hint"),
        battlefieldMode: game.i18n.localize("YAUS.Settings.Battlefield.Mode"),
        battlefieldModeHint: game.i18n.localize("YAUS.Settings.Battlefield.ModeHint"),
        critExp: game.i18n.localize("YAUS.Settings.CritExp.Name"),
        critExpHint: game.i18n.localize("YAUS.Settings.CritExp.Hint"),
        critFailExp: game.i18n.localize("YAUS.Settings.CritFailExp.Name"),
        critFailExpHint: game.i18n.localize("YAUS.Settings.CritFailExp.Hint"),
        critExpCooldown: game.i18n.localize("YAUS.Settings.CritExpCooldown.Name"),
        critExpCooldownHint: game.i18n.localize("YAUS.Settings.CritExpCooldown.Hint"),
        fistsDamageFormula: game.i18n.localize("YAUS.Settings.FistsDamageFormula.Name"),
        fistsDamageFormulaHint: game.i18n.localize("YAUS.Settings.FistsDamageFormula.Hint"),
        difficultyPresets: game.i18n.localize("YAUS.Settings.DifficultyPresets.Name"),
        difficultyPresetsHint: game.i18n.localize("YAUS.Settings.DifficultyPresets.Hint"),
        difficultyEasy: game.i18n.localize("YAUS.Difficulty.easy"),
        difficultyMedium: game.i18n.localize("YAUS.Difficulty.medium"),
        difficultyHard: game.i18n.localize("YAUS.Difficulty.hard"),
        difficultyVeryHard: game.i18n.localize("YAUS.Difficulty.veryHard"),
        difficultyImpossible: game.i18n.localize("YAUS.Difficulty.impossible"),
        defaultTheme: game.i18n.localize("YAUS.Settings.DefaultTheme.Name"),
        defaultThemeHint: game.i18n.localize("YAUS.Settings.DefaultTheme.Hint"),
        defaultSkills: game.i18n.localize("YAUS.Settings.DefaultSkills.Name"),
        defaultSkillsHint: game.i18n.localize("YAUS.Settings.DefaultSkills.Hint"),
        addDefaultSkill: game.i18n.localize("YAUS.Settings.DefaultSkills.Add"),
        defaultSkillsEmpty: game.i18n.localize("YAUS.Settings.DefaultSkills.Empty"),
        defaultSkillsEffects: game.i18n.localize("YAUS.Settings.DefaultSkills.Effects"),
        defaultSkillsProfessional: game.i18n.localize("YAUS.Skill.Professional"),
        defaultSkillsWeaponDefault: game.i18n.localize("YAUS.Settings.DefaultSkills.WeaponDefault"),
        addMissingSkillsToNpcs: game.i18n.localize("YAUS.Settings.DefaultSkills.AddMissingNpcs"),
        addMissingSkillsToCharacters: game.i18n.localize("YAUS.Settings.DefaultSkills.AddMissingCharacters"),
        renameDefaultSkillsOnActors: game.i18n.localize("YAUS.Settings.DefaultSkills.RenameOnActors"),
        renameDefaultSkillsOnActorsHint: game.i18n.localize("YAUS.Settings.DefaultSkills.RenameOnActorsHint"),
        tokenNames: game.i18n.localize("YAUS.Settings.TokenNames.Name"),
        tokenNamesHint: game.i18n.localize("YAUS.Settings.TokenNames.Hint"),
        forceInheritNpcTokenNames: game.i18n.localize("YAUS.Settings.TokenNames.ForceNpcs"),
        forceInheritCharacterTokenNames: game.i18n.localize("YAUS.Settings.TokenNames.ForceCharacters"),
        missingSkillsNone: game.i18n.localize("YAUS.Notifications.missingSkillsNone"),
        itemIcons: game.i18n.localize("YAUS.Settings.ItemIcons.Name"),
        itemIconsHint: game.i18n.localize("YAUS.Settings.ItemIcons.Hint"),
        font: game.i18n.localize("YAUS.Theme.Font"),
        textColor: game.i18n.localize("YAUS.Theme.TextColor"),
        backgroundColor: game.i18n.localize("YAUS.Theme.BackgroundColor"),
        backgroundColorOpacity: game.i18n.localize("YAUS.Theme.BackgroundOpacity"),
        nameFieldBackground: game.i18n.localize("YAUS.Theme.NameFieldBackground"),
        borderColor: game.i18n.localize("YAUS.Theme.BorderColor"),
        borderWidth: game.i18n.localize("YAUS.Theme.BorderWidth"),
        borderOpacity: game.i18n.localize("YAUS.Theme.BorderOpacity"),
        panelBorders: game.i18n.localize("YAUS.Theme.PanelBorders"),
        borderHint: game.i18n.localize("YAUS.Theme.BorderHint"),
        inventoryBackground: game.i18n.localize("YAUS.Theme.InventoryBackground"),
        inventoryHeaderBackground: game.i18n.localize("YAUS.Theme.InventoryHeaderBackground"),
        inventoryBorderColor: game.i18n.localize("YAUS.Theme.InventoryBorderColor"),
        positiveColor: game.i18n.localize("YAUS.Theme.PositiveColor"),
        negativeColor: game.i18n.localize("YAUS.Theme.NegativeColor"),
        stressColor: game.i18n.localize("YAUS.Theme.StressColor"),
        featureIconColor: game.i18n.localize("YAUS.Theme.FeatureIconColor"),
        featureIconOpacity: game.i18n.localize("YAUS.Theme.FeatureIconOpacity"),
        overlayTheme: game.i18n.localize("YAUS.Settings.ActionOverlayTheme.Name"),
        overlayThemeHint: game.i18n.localize("YAUS.Settings.ActionOverlayTheme.Hint"),
        overlayBackground: game.i18n.localize("YAUS.Theme.OverlayBackground"),
        overlayBackgroundOpacity: game.i18n.localize("YAUS.Theme.OverlayBackgroundOpacity"),
        overlayFieldBackground: game.i18n.localize("YAUS.Theme.OverlayFieldBackground"),
        overlayFieldOpacity: game.i18n.localize("YAUS.Theme.OverlayFieldOpacity"),
        overlayBarColor: game.i18n.localize("YAUS.Theme.OverlayBarColor"),
        overlayHpBarColor: game.i18n.localize("YAUS.Theme.OverlayHpBarColor"),
        overlayStressBarColor: game.i18n.localize("YAUS.Theme.OverlayStressBarColor"),
        overlayFateBarColor: game.i18n.localize("YAUS.Theme.OverlayFateBarColor"),
        overlayCustomBarColor: game.i18n.localize("YAUS.Theme.OverlayCustomBarColor"),
        overlayPositiveButtonColor: game.i18n.localize("YAUS.Theme.OverlayPositiveButtonColor"),
        overlayNegativeButtonColor: game.i18n.localize("YAUS.Theme.OverlayNegativeButtonColor"),
        overlayIconColor: game.i18n.localize("YAUS.Theme.OverlayIconColor"),
        overlayIconTextColor: game.i18n.localize("YAUS.Theme.OverlayIconTextColor"),
        overlayButtonColor: game.i18n.localize("YAUS.Theme.OverlayButtonColor"),
        chatTheme: game.i18n.localize("YAUS.Settings.ChatTheme.Name"),
        chatThemeHint: game.i18n.localize("YAUS.Settings.ChatTheme.Hint"),
        chatFont: game.i18n.localize("YAUS.Theme.ChatFont"),
        chatBackground: game.i18n.localize("YAUS.Theme.ChatBackground"),
        chatBackgroundOpacity: game.i18n.localize("YAUS.Theme.ChatBackgroundOpacity"),
        chatWrapperBackground: game.i18n.localize("YAUS.Theme.ChatWrapperBackground"),
        chatWrapperBackgroundOpacity: game.i18n.localize("YAUS.Theme.ChatWrapperBackgroundOpacity"),
        chatBorderColor: game.i18n.localize("YAUS.Theme.ChatBorderColor"),
        chatTextColor: game.i18n.localize("YAUS.Theme.ChatTextColor"),
        chatMutedTextColor: game.i18n.localize("YAUS.Theme.ChatMutedTextColor"),
        chatHeaderTextColor: game.i18n.localize("YAUS.Theme.ChatHeaderTextColor"),
        chatAccentTextColor: game.i18n.localize("YAUS.Theme.ChatAccentTextColor"),
        chatPositiveTextColor: game.i18n.localize("YAUS.Theme.ChatPositiveTextColor"),
        chatNegativeTextColor: game.i18n.localize("YAUS.Theme.ChatNegativeTextColor"),
        dialogTheme: game.i18n.localize("YAUS.Settings.DialogTheme.Name"),
        dialogThemeHint: game.i18n.localize("YAUS.Settings.DialogTheme.Hint"),
        dialogBackground: game.i18n.localize("YAUS.Theme.DialogBackground"),
        dialogBackgroundOpacity: game.i18n.localize("YAUS.Theme.DialogBackgroundOpacity"),
        dialogFieldBackground: game.i18n.localize("YAUS.Theme.DialogFieldBackground"),
        dialogFieldOpacity: game.i18n.localize("YAUS.Theme.DialogFieldOpacity"),
        dialogRollButtonText: game.i18n.localize("YAUS.Theme.DialogRollButtonText"),
        save: game.i18n.localize("YAUS.Common.Save")
      }
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    const highStressIcon = this.element?.querySelector("[data-flag-icon]");
    const pickHighStressIcon = this.element?.querySelector("[data-pick-flag-icon]");
    pickHighStressIcon?.addEventListener("click", () => {
      if (!highStressIcon) return;
      const picker = new FilePicker.implementation({
        type: "image",
        current: highStressIcon.value,
        callback: path => {
          highStressIcon.value = path;
        }
      });
      picker.browse();
    });
    const presetSelect = this.element?.querySelector("[name='colorThemePreset']");
    const styleSelect = this.element?.querySelector("[name='interfaceStyle']");
    if (styleSelect && presetSelect) {
      // Keep unfinished color edits while the GM compares both styles in the same form.
      let current = styleSelect.value;
      const drafts = new Map();
      const fields = [presetSelect, ...this.element.querySelectorAll(".theme-grid :is(input, select)")];
      styleSelect.addEventListener("change", () => {
        drafts.set(current, fields.map(field => field.type === "checkbox" ? field.checked : field.value));
        current = styleSelect.value;
        const draft = drafts.get(current);
        if (draft) {
          fields.forEach((field, i) => {
            if (field.type === "checkbox") field.checked = draft[i];
            else field.value = draft[i];
          });
          return;
        }
        presetSelect.value = getColorThemePreset(current);
        this._applyColorPreset({
          charsheet: getDefaultTheme(current),
          overlay: getActionOverlayTheme(current),
          chat: getChatTheme(current),
          dialog: getDialogTheme(current)
        });
      });
    }
    if (presetSelect) {
      presetSelect.addEventListener("change", () => {
        const preset = COLOR_THEME_PRESETS[presetSelect.value];
        if (preset) this._applyColorPreset(preset);
      });
      for (const field of this.element.querySelectorAll(".theme-grid input, .theme-grid select")) {
        field.addEventListener("change", () => {
          if (presetSelect.value !== "custom") presetSelect.value = "custom";
        });
      }
    }
    for (const select of this.element?.querySelectorAll("[data-default-skill-weapon]") ?? []) {
      select.addEventListener("change", async () => {
        try {
          await updateDefaultSkillWeaponDefault(select.dataset.skillId, select.value);
          const skills = getDefaultSkills();
          for (const field of this.element.querySelectorAll("[data-default-skill-weapon]")) {
            const skill = skills.find(entry => entry.id === field.dataset.skillId);
            if (skill) field.value = skill.weaponDefault ?? "";
          }
        } catch (error) {
          notifyError(error);
        }
      });
    }
  }

  _applyColorPreset(preset) {
    const set = (name, value) => {
      const field = this.element.querySelector(`[name="${name}"]`);
      if (field) field.value = value;
    };
    const charsheet = preset.charsheet;
    set("font", charsheet.font);
    set("textColor", charsheet.textColor);
    set("backgroundColor", charsheet.backgroundColor);
    set("backgroundColorOpacity", charsheet.backgroundOpacity);
    set("nameFieldBackground", charsheet.nameFieldBackground);
    set("borderColor", charsheet.borderColor);
    set("borderWidth", charsheet.borderWidth);
    set("borderOpacity", charsheet.borderOpacity);
    set("inventoryBackground", charsheet.inventoryBackground);
    set("inventoryHeaderBackground", charsheet.inventoryHeaderBackground);
    set("inventoryBorderColor", charsheet.inventoryBorderColor);
    set("positiveColor", charsheet.positiveColor);
    set("negativeColor", charsheet.negativeColor);
    set("stressColor", charsheet.stressColor);
    set("featureIconColor", charsheet.featureIconColor);
    set("featureIconOpacity", charsheet.featureIconOpacity);
    const panelBorders = this.element.querySelector("[name='panelBorders']");
    if (panelBorders) panelBorders.checked = Boolean(charsheet.panelBorders);

    const overlay = preset.overlay;
    set("overlayBackground", overlay.background);
    set("overlayBackgroundOpacity", overlay.backgroundOpacity);
    set("overlayFieldBackground", overlay.fieldBackground);
    set("overlayFieldOpacity", overlay.fieldOpacity);
    set("overlayBarColor", overlay.barColor);
    set("overlayHpBarColor", overlay.hpBarColor);
    set("overlayStressBarColor", overlay.stressBarColor);
    set("overlayFateBarColor", overlay.fateBarColor);
    set("overlayCustomBarColor", overlay.customBarColor);
    set("overlayPositiveButtonColor", overlay.positiveButtonColor);
    set("overlayNegativeButtonColor", overlay.negativeButtonColor);
    set("overlayIconColor", overlay.iconColor);
    set("overlayIconTextColor", overlay.iconTextColor);
    set("overlayButtonColor", overlay.buttonColor);

    const chat = preset.chat;
    set("chatFont", chat.font);
    set("chatBackground", chat.background);
    set("chatBackgroundOpacity", chat.backgroundOpacity);
    set("chatWrapperBackground", chat.wrapperBackground);
    set("chatWrapperBackgroundOpacity", chat.wrapperBackgroundOpacity);
    set("chatBorderColor", chat.borderColor);
    set("chatTextColor", chat.textColor);
    set("chatMutedTextColor", chat.mutedTextColor);
    set("chatHeaderTextColor", chat.headerTextColor);
    set("chatAccentTextColor", chat.accentTextColor);
    set("chatPositiveTextColor", chat.positiveTextColor);
    set("chatNegativeTextColor", chat.negativeTextColor);

    const dialog = preset.dialog;
    set("dialogBackground", dialog.background);
    set("dialogBackgroundOpacity", dialog.backgroundOpacity);
    set("dialogFieldBackground", dialog.fieldBackground);
    set("dialogFieldOpacity", dialog.fieldOpacity);
    set("dialogRollButtonText", dialog.rollButtonText);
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
        maxEquippedArmor: raw.maxEquippedArmor,
        parameterLimit: raw.parameterLimit,
        professionalSkillLimit: raw.professionalSkillLimit,
        injuryCheckMode: raw.injuryCheckMode,
        injuryCheckStatic: raw.injuryCheckStatic,
        injuryThresholdMode: raw.injuryThresholdMode,
        injuryThresholdStatic: raw.injuryThresholdStatic,
        stressThresholdMode: raw.stressThresholdMode,
        stressPenalty: raw.stressPenalty,
        fatePenaltyMode: raw.fatePenaltyMode,
        highStressIconEnabled: Boolean(raw.highStressIconEnabled),
        highStressIcon: raw.highStressIcon,
        critExp: raw.critExp,
        critFailExp: raw.critFailExp,
        critExpCooldownMinutes: raw.critExpCooldownMinutes,
        fistsDamageFormula: raw.fistsDamageFormula,
        skillsDisplay: raw.skillsDisplay,
        baseNpcAttackName: raw.baseNpcAttackName,
        baseNpcAttackParameter: raw.baseNpcAttackParameter,
        baseNpcAttackSkill: raw.baseNpcAttackSkill,
        baseNpcAttackDamage: raw.baseNpcAttackDamage,
        difficulties: {
          easy: raw.difficultyEasy,
          medium: raw.difficultyMedium,
          hard: raw.difficultyHard,
          veryHard: raw.difficultyVeryHard,
          impossible: raw.difficultyImpossible
        },
        font: raw.font,
        textColor: raw.textColor,
        backgroundColor: raw.backgroundColor,
        backgroundColorOpacity: raw.backgroundColorOpacity,
        nameFieldBackground: raw.nameFieldBackground,
        borderColor: raw.borderColor,
        borderWidth: raw.borderWidth,
        borderOpacity: raw.borderOpacity,
        panelBorders: Boolean(raw.panelBorders),
        inventoryBackground: raw.inventoryBackground,
        inventoryHeaderBackground: raw.inventoryHeaderBackground,
        inventoryBorderColor: raw.inventoryBorderColor,
        positiveColor: raw.positiveColor,
        negativeColor: raw.negativeColor,
        stressColor: raw.stressColor,
        featureIconColor: raw.featureIconColor,
        featureIconOpacity: raw.featureIconOpacity,
        overlayTheme: {
          background: raw.overlayBackground,
          backgroundOpacity: raw.overlayBackgroundOpacity,
          fieldBackground: raw.overlayFieldBackground,
          fieldOpacity: raw.overlayFieldOpacity,
          barColor: raw.overlayBarColor,
          hpBarColor: raw.overlayHpBarColor,
          stressBarColor: raw.overlayStressBarColor,
          fateBarColor: raw.overlayFateBarColor,
          customBarColor: raw.overlayCustomBarColor,
          positiveButtonColor: raw.overlayPositiveButtonColor,
          negativeButtonColor: raw.overlayNegativeButtonColor,
          iconColor: raw.overlayIconColor,
          iconTextColor: raw.overlayIconTextColor,
          buttonColor: raw.overlayButtonColor
        },
        battlefieldMode: raw.battlefieldMode,
        chatTheme: {
          font: raw.chatFont,
          background: raw.chatBackground,
          backgroundOpacity: raw.chatBackgroundOpacity,
          wrapperBackground: raw.chatWrapperBackground,
          wrapperBackgroundOpacity: raw.chatWrapperBackgroundOpacity,
          borderColor: raw.chatBorderColor,
          textColor: raw.chatTextColor,
          mutedTextColor: raw.chatMutedTextColor,
          headerTextColor: raw.chatHeaderTextColor,
          accentTextColor: raw.chatAccentTextColor,
          positiveTextColor: raw.chatPositiveTextColor,
          negativeTextColor: raw.chatNegativeTextColor
        },
        dialogTheme: {
          background: raw.dialogBackground,
          backgroundOpacity: raw.dialogBackgroundOpacity,
          fieldBackground: raw.dialogFieldBackground,
          fieldOpacity: raw.dialogFieldOpacity,
          rollButtonText: raw.dialogRollButtonText
        },
        interfaceStyle: raw.interfaceStyle,
        colorThemePreset: raw.colorThemePreset,
        itemIcons: {
          weapon: raw.itemIconWeapon,
          armor: raw.itemIconArmor,
          clothing: raw.itemIconClothing,
          misc: raw.itemIconMisc
        }
      });
      applyGlobalAppearance();
      actionOverlay.applyTheme();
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

  static async _onAddDefaultSkill() {
    try {
      const data = await openSkillDialog(null, {
        defaultDefinition: true,
        skills: settingsSnapshot().defaultSkills
      });
      if (!data) return;
      await createDefaultSkill(data);
      ui.notifications.info(game.i18n.localize("YAUS.Notifications.defaultSkillAdded"));
      await this.render();
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onEditDefaultSkill(event, target) {
    try {
      const id = target.dataset.skillId;
      const snapshot = settingsSnapshot();
      const skill = snapshot.defaultSkills.find(entry => entry.id === id);
      if (!skill) return;
      const data = await openSkillDialog(skill, {
        defaultDefinition: true,
        skills: snapshot.defaultSkills
      });
      if (!data) return;
      await updateDefaultSkill(id, data);
      ui.notifications.info(game.i18n.localize("YAUS.Notifications.defaultSkillUpdated"));
      await this.render();
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onRemoveDefaultSkill(event, target) {
    try {
      const id = target.dataset.skillId;
      const skill = settingsSnapshot().defaultSkills.find(entry => entry.id === id);
      if (!skill) return;
      const confirmed = await confirmDelete(
        game.i18n.localize("YAUS.Settings.DefaultSkills.RemoveTitle"),
        game.i18n.format("YAUS.Settings.DefaultSkills.RemoveMessage", { name: skill.name })
      );
      if (!confirmed) return;
      await removeDefaultSkill(id);
      ui.notifications.info(game.i18n.localize("YAUS.Notifications.defaultSkillRemoved"));
      await this.render();
    } catch (error) {
      notifyError(error);
    }
  }

  async _addMissingDefaultSkills(actorType) {
    try {
      const result = await addMissingDefaultSkillsToActors(actorType);
      if (result.skills > 0) {
        ui.notifications.info(game.i18n.format("YAUS.Notifications.missingSkillsAdded", {
          actors: result.actors,
          skills: result.skills
        }));
      } else {
        ui.notifications.info(game.i18n.localize("YAUS.Notifications.missingSkillsNone"));
      }
      await this.render();
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onAddMissingSkillsToNpcs() {
    await this._addMissingDefaultSkills("npc");
  }

  static async _onAddMissingSkillsToCharacters() {
    await this._addMissingDefaultSkills("character");
  }

  static async _onRenameDefaultSkillsOnActors() {
    try {
      const result = await renameDefaultSkillsOnActors();
      if (result.skills > 0) {
        ui.notifications.info(game.i18n.format("YAUS.Notifications.skillsRenamed", {
          actors: result.actors,
          skills: result.skills
        }));
      } else {
        ui.notifications.info(game.i18n.localize("YAUS.Notifications.skillsRenamedNone"));
      }
      await this.render();
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onForceInheritNpcTokenNames() {
    await this._forceInheritTokenNames("npc");
  }

  static async _onForceInheritCharacterTokenNames() {
    await this._forceInheritTokenNames("character");
  }

  async _forceInheritTokenNames(group) {
    try {
      const result = await forceInheritTokenNames(group);
      if (!result.actors) {
        ui.notifications.warn(game.i18n.localize("YAUS.Notifications.tokenNamesNoActors"));
      } else {
        ui.notifications.info(game.i18n.format("YAUS.Notifications.tokenNamesInherited", {
          actors: result.actors,
          tokens: result.tokens
        }));
      }
      await this.render();
    } catch (error) {
      notifyError(error);
    }
  }

  _baseNpcAttackFormValues() {
    const elements = this.form?.elements;
    return {
      name: elements?.namedItem("baseNpcAttackName")?.value,
      parameterId: elements?.namedItem("baseNpcAttackParameter")?.value,
      skillId: elements?.namedItem("baseNpcAttackSkill")?.value,
      damage: elements?.namedItem("baseNpcAttackDamage")?.value
    };
  }

  static async _onApplyBaseNpcAttack() {
    try {
      const settings = await saveBaseNpcAttackSettings(this._baseNpcAttackFormValues());
      const result = await applyBaseNpcAttackToAll(settings);
      if (result.actors > 0) {
        ui.notifications.info(game.i18n.format(
          "YAUS.Notifications.baseAttackApplied",
          result
        ));
      } else {
        ui.notifications.info(game.i18n.localize("YAUS.Notifications.baseAttackNone"));
      }
      await this.render();
    } catch (error) {
      notifyError(error);
    }
  }
}
