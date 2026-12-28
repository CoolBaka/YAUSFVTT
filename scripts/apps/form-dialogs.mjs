import {
  CRIT_MODES,
  ITEM_TYPES,
  RANGE_BANDS,
  RESOURCE_MAX_MODES,
  RESOURCE_TYPES,
  SYSTEM_ID,
  WEAPON_TYPES
} from "../config.mjs";
import { getParameterDefinitions, getParameterLimit } from "../settings.mjs";
import { normalizeEffects } from "../rules/effects.mjs";
import {
  effectAttackTypeOptions,
  effectCategoryOptions,
  effectSkillModeOptions,
  effectTargetOptions
} from "../helpers/effects.mjs";
import { parameterAbbreviation, parameterLabel } from "../helpers/parameters.mjs";
import { resourceOptions } from "../helpers/resources.mjs";
import { isPhaseClockActive } from "../helpers/phase-clock.mjs";
import {
  TIME_REPLENISH_MODES,
  TIME_REPLENISH_UNITS,
  normalizeTimeReplenish
} from "../helpers/time-replenish.mjs";

async function inputDialog({
  title,
  template,
  context,
  width = 480,
  render = null,
  collect = null
}) {
  const content = await foundry.applications.handlebars.renderTemplate(
    `systems/${SYSTEM_ID}/templates/dialogs/${template}`,
    context
  );
  const contentElement = document.createElement("div");
  contentElement.innerHTML = content;
  return foundry.applications.api.DialogV2.input({
    classes: ["dialog", "yaus-input-dialog"],
    window: { title },
    position: { width },
    content: contentElement,
    ok: {
      label: game.i18n.localize("YAUS.Common.Save"),
      ...(collect ? {
        callback: (event, button) => {
          const data = new foundry.applications.ux.FormDataExtended(button.form).object;
          return collect(button.form, data);
        }
      } : {})
    },
    ...(render ? { render: (event, dialog) => render(dialog.element) } : {})
  });
}

function checked(value) {
  return value === true || value === "true" || value === "on" || value === 1;
}

function rangeFieldName(bandId, prefix) {
  return `${prefix}${bandId[0].toUpperCase()}${bandId.slice(1)}`;
}

function rangeBandsContext(item) {
  return RANGE_BANDS.map(band => ({
    id: band.id,
    label: game.i18n.localize(band.labelKey),
    modifier: Number(item?.rangeModifiers?.[band.id]) || 0,
    disabled: Boolean(item?.rangeDisabled?.[band.id]),
    modifierName: rangeFieldName(band.id, "rangeModifier"),
    disabledName: rangeFieldName(band.id, "rangeDisabled")
  }));
}

function defaultRangeOptions(selected) {
  const value = RANGE_BANDS.some(band => band.id === selected) ? selected : "normal";
  return RANGE_BANDS.map(band => ({
    id: band.id,
    label: game.i18n.localize(band.labelKey),
    selected: band.id === value
  }));
}

function effectContext(effects, { skills = [] } = {}) {
  return {
    effects: normalizeEffects(effects),
    effectCategories: effectCategoryOptions(),
    effectTargets: effectTargetOptions(getParameterDefinitions(), skills),
    effectAttackTypes: effectAttackTypeOptions(),
    effectSkillModes: effectSkillModeOptions()
  };
}

function criticalEffectContext(effects, mode = "doubleDamage") {
  const selectedMode = CRIT_MODES.includes(mode) ? mode : "doubleDamage";
  return {
    critEffects: normalizeEffects(effects),
    critMode: selectedMode,
    critModeOptions: [
      {
        id: "effect",
        label: game.i18n.localize("YAUS.Critical.AddEffect"),
        selected: selectedMode === "effect"
      },
      {
        id: "doubleDamage",
        label: game.i18n.localize("YAUS.Critical.DoubleDamage"),
        selected: selectedMode === "doubleDamage"
      },
      {
        id: "addDamage",
        label: game.i18n.localize("YAUS.Critical.AddDamage"),
        selected: selectedMode === "addDamage"
      }
    ],
    critEffectTargets: effectTargetOptions()
      .filter(option => option.category === "event")
      .map(option => ({
        ...option,
        defaultSelected: option.value === "event.targetStress"
      })),
    critEffectAttackTypes: effectAttackTypeOptions()
  };
}

function effectLabels() {
  return {
    mechanicalChanges: game.i18n.localize("YAUS.Effects.MechanicalChanges"),
    addEffect: game.i18n.localize("YAUS.Effects.Add"),
    removeEffect: game.i18n.localize("YAUS.Effects.Remove"),
    effectValue: game.i18n.localize("YAUS.Effects.Value"),
    attackType: game.i18n.localize("YAUS.Effects.AttackType"),
    skillMode: game.i18n.localize("YAUS.Effects.SkillMode"),
    perLevel: game.i18n.localize("YAUS.Effects.PerLevel"),
    perLevelHint: game.i18n.localize("YAUS.Effects.PerLevelHint")
  };
}

function collectEffects(form) {
  return [...form.querySelectorAll("[data-effect-row]")].map(row => ({
    category: row.querySelector("[data-effect-category]")?.value ?? "stat",
    target: row.querySelector("[data-effect-target]")?.value ?? "",
    value: Number(row.querySelector("[data-effect-value]")?.value ?? 0),
    perLevel: Boolean(row.querySelector("[data-effect-per-level]")?.checked),
    attackType: row.querySelector("[data-effect-attack-type]")?.value ?? "any",
    mode: row.querySelector("[data-effect-skill-mode]")?.value ?? "changeLevel"
  })).filter(effect => effect.target);
}

function collectCritEffects(form) {
  return [...form.querySelectorAll("[data-crit-effect-row]")].map(row => ({
    category: "onHit",
    target: row.querySelector("[data-effect-target]")?.value ?? "",
    value: Number(row.querySelector("[data-effect-value]")?.value ?? 0),
    attackType: row.querySelector("[data-effect-attack-type]")?.value ?? "any"
  })).filter(effect => effect.target);
}

function bindEffectRow(row) {
  const category = row.querySelector("[data-effect-category]");
  const target = row.querySelector("[data-effect-target]");
  const attackType = row.querySelector("[data-effect-attack-type]");
  const skillMode = row.querySelector("[data-effect-skill-mode]");
  if (!category || !target) return;

  const filterTargets = () => {
    let firstValue = "";
    const isEventCategory = category.value === "onHit" || category.value === "onBeingHit";
    for (const option of target.options) {
      const visible = option.dataset.category === category.value
        || (isEventCategory && option.dataset.category === "event");
      option.hidden = !visible;
      option.style.display = visible ? "" : "none";
      option.disabled = !visible;
      if (visible && !firstValue) firstValue = option.value;
    }
    if (!target.value || target.selectedOptions[0]?.disabled) {
      target.value = firstValue;
    }
    if (attackType) {
      attackType.hidden = !isEventCategory;
    }
    if (skillMode) skillMode.hidden = category.value !== "skill";
    const perLevel = row.querySelector(".effect-per-level");
    if (perLevel) {
      perLevel.hidden = category.value === "skill" && skillMode?.value === "limitMax";
    }
  };

  category.addEventListener("change", filterTargets);
  skillMode?.addEventListener("change", filterTargets);
  row.querySelector("[data-remove-effect]")?.addEventListener("click", () => row.remove());
  filterTargets();
}

function bindEffectsEditor(root) {
  const list = root.querySelector("[data-effects-list]");
  const template = root.querySelector("[data-effect-template]");
  const addButton = root.querySelector("[data-add-effect]");
  if (!list || !template || !addButton) return;

  list.querySelectorAll("[data-effect-row]").forEach(bindEffectRow);
  addButton.addEventListener("click", () => {
    const clone = template.content.firstElementChild.cloneNode(true);
    list.append(clone);
    bindEffectRow(clone);
  });
}

function bindCritEffectsEditor(root) {
  const list = root.querySelector("[data-crit-effects-list]");
  const template = root.querySelector("[data-crit-effect-template]");
  const addButton = root.querySelector("[data-add-crit-effect]");
  if (!list || !template || !addButton) return;

  const bindRow = row => {
    row.querySelector("[data-remove-crit-effect]")?.addEventListener("click", () => row.remove());
  };
  list.querySelectorAll("[data-crit-effect-row]").forEach(bindRow);
  addButton.addEventListener("click", () => {
    const clone = template.content.firstElementChild.cloneNode(true);
    list.append(clone);
    bindRow(clone);
  });
}

function bindCriticalEditor(root) {
  const enabled = root.querySelector("[data-crit-enabled]");
  const fields = root.querySelector("[data-crit-fields]");
  const mode = root.querySelector("[data-crit-mode]");
  const damageField = root.querySelector("[data-crit-damage-field]");
  const effectsField = root.querySelector("[data-crit-effects-field]");
  if (!enabled || !fields) return;
  const update = () => {
    fields.hidden = !enabled.checked;
    if (damageField) damageField.hidden = mode?.value !== "addDamage";
    if (effectsField) effectsField.hidden = mode?.value !== "effect";
  };
  enabled.addEventListener("change", update);
  mode?.addEventListener("change", update);
  update();
}

function bindFeatureEditor(root) {
  const kind = root.querySelector("[name='kind']");
  const fields = root.querySelectorAll("[data-temporary-fields]");
  if (!kind || !fields.length) return;
  const update = () => {
    for (const field of fields) field.hidden = kind.value !== "temporary";
  };
  kind.addEventListener("change", update);
  update();

  const iconInput = root.querySelector("[data-feature-icon]");
  const pickIcon = root.querySelector("[data-pick-feature-icon]");
  pickIcon?.addEventListener("click", () => {
    if (!iconInput) return;
    const picker = new FilePicker.implementation({
      type: "image",
      current: iconInput.value || "icons/svg/",
      callback: path => {
        iconInput.value = path;
      }
    });
    picker.browse();
  });
}

function bindResourceEditor(root) {
  const resourceSelect = root.querySelector("[name='resourceId']");
  const costInput = root.querySelector("[name='resourceCost']");
  if (!resourceSelect || !costInput) return;
  resourceSelect.addEventListener("change", () => {
    if (!resourceSelect.value) return;
    if (Number(costInput.value) > 0) return;
    costInput.value = "1";
  });
}

function bindRangeEditor(root) {
  const rangeEnabled = root.querySelector("[data-range-enabled]");
  const rangeFields = root.querySelector("[data-range-fields]");
  if (!rangeEnabled || !rangeFields) return;
  const update = () => {
    rangeFields.hidden = !rangeEnabled.checked;
  };
  rangeEnabled.addEventListener("change", update);
  update();
}

function bindItemEditor(root) {
  const typeSelect = root.querySelector("[data-item-type]");
  const weaponTypeSelect = root.querySelector("[data-weapon-type]");
  const specialFields = root.querySelector("[data-special-fields]");
  const rangeSection = root.querySelector("[data-range-section]");
  const rangeToggleRow = root.querySelector("[data-range-toggle-row]");
  const rangeFields = root.querySelector("[data-range-fields]");
  const rangeEnabled = root.querySelector("[data-range-enabled]");
  if (!typeSelect || !weaponTypeSelect) return;

  const updateSections = () => {
    const type = typeSelect.value;
    const weaponType = weaponTypeSelect.value;
    root.querySelectorAll("[data-item-section]").forEach(section => {
      const sectionType = section.dataset.itemSection;
      const visible = sectionType === type
        || (sectionType === "defense" && type === "armor");
      section.hidden = !visible;
    });
    if (specialFields) {
      specialFields.hidden = !(type === "weapon" && weaponType === "special");
    }
    const rangeCapable = type === "weapon"
      && (weaponType === "rangedAgi" || weaponType === "rangedStr" || weaponType === "special");
    if (rangeSection) rangeSection.hidden = !rangeCapable;
    if (rangeToggleRow) rangeToggleRow.hidden = !(rangeCapable && weaponType === "special");
    if (rangeFields) {
      rangeFields.hidden = !(rangeCapable
        && (weaponType !== "special" || Boolean(rangeEnabled?.checked)));
    }
  };

  typeSelect.addEventListener("change", updateSections);
  weaponTypeSelect.addEventListener("change", updateSections);
  rangeEnabled?.addEventListener("change", updateSections);
  updateSections();

  const imageInput = root.querySelector("[data-item-image]");
  root.querySelector("[data-pick-image]")?.addEventListener("click", () => {
    if (!imageInput) return;
    const picker = new FilePicker.implementation({
      type: "image",
      current: imageInput.value,
      callback: path => {
        imageInput.value = path;
      }
    });
    picker.browse();
  });
}

export async function openParameterDialog(definition = null) {
  const isAdditional = !definition || definition.kind === "additional";
  const parameterLimit = getParameterLimit();
  const raw = await inputDialog({
    title: game.i18n.localize(definition ? "YAUS.ParameterDialog.EditTitle" : "YAUS.ParameterDialog.AddTitle"),
    template: "parameter-edit.hbs",
    context: {
      isNew: !definition,
      isBase: definition?.kind === "base",
      id: definition?.id ?? "",
      label: definition?.label ?? "",
      abbreviation: definition?.abbreviation ?? "",
      max: definition?.max ?? parameterLimit,
      maxLimit: parameterLimit,
      excludeFromNpc: Boolean(definition?.excludeFromNpc),
      showMax: isAdditional,
      labels: {
        label: game.i18n.localize("YAUS.ParameterDialog.Label"),
        abbreviation: game.i18n.localize("YAUS.ParameterDialog.Abbreviation"),
        max: game.i18n.localize("YAUS.ParameterDialog.Max"),
        maxHint: game.i18n.localize("YAUS.ParameterDialog.MaxHint"),
        excludeFromNpc: game.i18n.localize("YAUS.ParameterDialog.ExcludeFromNpc"),
        baseHint: game.i18n.localize("YAUS.ParameterDialog.BaseHint")
      }
    }
  });
  if (!raw) return null;
  return {
    label: String(raw.label ?? "").trim(),
    abbreviation: String(raw.abbreviation ?? "").trim(),
    max: Math.min(parameterLimit, Math.max(1, Number(raw.max ?? parameterLimit))),
    excludeFromNpc: checked(raw.excludeFromNpc)
  };
}

function bindResourceMaxEditor(root) {
  const mode = root.querySelector("[data-resource-max-mode]");
  if (!mode) return;
  const fixed = root.querySelector("[data-resource-fixed-max]");
  const parameter = root.querySelector("[data-resource-parameter-max]");
  const skill = root.querySelector("[data-resource-skill-max]");
  const update = () => {
    if (fixed) fixed.hidden = mode.value !== "fixed";
    if (parameter) parameter.hidden = mode.value !== "parameter";
    if (skill) skill.hidden = mode.value !== "skill";
  };
  mode.addEventListener("change", update);
  update();
}

function bindResourceTimeEditor(root) {
  const type = root.querySelector("[name='type']");
  const section = root.querySelector("[data-resource-time-section]");
  const checkbox = root.querySelector("[name='timeReplenishEnabled']");
  const options = root.querySelector("[data-resource-time-options]");
  if (!section) return;
  const update = () => {
    section.hidden = type?.value !== "natural";
    if (options) options.hidden = !checkbox?.checked;
  };
  type?.addEventListener("change", update);
  checkbox?.addEventListener("change", update);
  update();
}

export async function openResourceDialog(resource = null, {
  parameters = getParameterDefinitions(),
  skills = []
} = {}) {
  const selectedType = RESOURCE_TYPES.includes(resource?.type) ? resource.type : "ordinary";
  const selectedMaxMode = RESOURCE_MAX_MODES.includes(resource?.maxMode)
    ? resource.maxMode
    : "fixed";
  const selectedMaxSource = String(resource?.maxSource ?? "");
  const phaseClockActive = isPhaseClockActive();
  const timeReplenish = normalizeTimeReplenish(resource?.timeReplenish);
  const raw = await inputDialog({
    title: game.i18n.localize(resource ? "YAUS.ResourceDialog.EditTitle" : "YAUS.ResourceDialog.AddTitle"),
    template: "resource-edit.hbs",
    context: {
      isNew: !resource,
      name: resource?.name ?? "",
      description: resource?.description ?? "",
      type: selectedType,
      isNatural: selectedType === "natural",
      value: resource?.value ?? 0,
      max: resource?.max ?? "",
      maxMode: selectedMaxMode,
      phaseClockActive,
      timeReplenish,
      maxModeOptions: RESOURCE_MAX_MODES.map(mode => ({
        id: mode,
        label: game.i18n.localize(`YAUS.ResourceMaxMode.${mode}`),
        selected: mode === selectedMaxMode
      })),
      timeModeOptions: TIME_REPLENISH_MODES.map(mode => ({
        id: mode,
        label: game.i18n.localize(`YAUS.ResourceTime.Mode.${mode}`),
        selected: mode === timeReplenish.mode
      })),
      timeUnitOptions: TIME_REPLENISH_UNITS.map(unit => ({
        id: unit,
        label: game.i18n.localize(`YAUS.ResourceTime.Unit.${unit}`),
        selected: unit === timeReplenish.unit
      })),
      parameterOptions: parameters.map(definition => ({
        id: definition.id,
        label: `${parameterLabel(definition)} (${parameterAbbreviation(definition)})`,
        selected: definition.id === selectedMaxSource
      })),
      skillOptions: skills.map(skill => ({
        id: skill.id,
        label: `${skill.name} (${skill.level})`,
        selected: skill.id === selectedMaxSource
      })),
      typeOptions: RESOURCE_TYPES.map(type => ({
        id: type,
        label: game.i18n.localize(`YAUS.ResourceType.${type}`),
        selected: type === selectedType
      })),
      labels: {
        name: game.i18n.localize("YAUS.ResourceDialog.Name"),
        description: game.i18n.localize("YAUS.ResourceDialog.Description"),
        type: game.i18n.localize("YAUS.ResourceDialog.Type"),
        value: game.i18n.localize("YAUS.ResourceDialog.Value"),
        max: game.i18n.localize("YAUS.ResourceDialog.Max"),
        maxMode: game.i18n.localize("YAUS.ResourceDialog.MaxMode"),
        maxHint: game.i18n.localize("YAUS.ResourceDialog.MaxHint"),
        maxSource: game.i18n.localize("YAUS.ResourceDialog.MaxSource"),
        timeReplenish: game.i18n.localize("YAUS.ResourceDialog.TimeReplenish"),
        timeReplenishHint: game.i18n.localize("YAUS.ResourceDialog.TimeReplenishHint"),
        timeMode: game.i18n.localize("YAUS.ResourceDialog.TimeMode"),
        timeEvery: game.i18n.localize("YAUS.ResourceDialog.TimeEvery"),
        timeUnit: game.i18n.localize("YAUS.ResourceDialog.TimeUnit")
      }
    },
    width: 460,
    render: root => {
      bindResourceMaxEditor(root);
      bindResourceTimeEditor(root);
    }
  });
  if (!raw) return null;
  const maxText = String(raw.max ?? "").trim();
  const maxMode = RESOURCE_MAX_MODES.includes(raw.maxMode) ? raw.maxMode : "fixed";
  const timeReplenishData = phaseClockActive
    ? normalizeTimeReplenish({
      enabled: checked(raw.timeReplenishEnabled),
      mode: raw.timeReplenishMode,
      interval: raw.timeReplenishInterval,
      unit: raw.timeReplenishUnit
    }, timeReplenish)
    : resource?.timeReplenish;
  return {
    name: String(raw.name ?? "").trim(),
    description: String(raw.description ?? ""),
    type: String(raw.type ?? "ordinary"),
    value: Number(raw.value ?? 0),
    max: maxText === "" ? null : Number(maxText),
    maxMode,
    maxSource: maxMode === "parameter"
      ? String(raw.parameterMaxSource ?? "")
      : maxMode === "skill"
        ? String(raw.skillMaxSource ?? "")
        : "",
    ...(timeReplenishData ? { timeReplenish: timeReplenishData } : {})
  };
}

export async function openSkillDialog(skill = null, {
  allowProfessional = true,
  defaultDefinition = false,
  skills = []
} = {}) {
  const raw = await inputDialog({
    title: game.i18n.localize(skill ? "YAUS.SkillDialog.EditTitle" : "YAUS.SkillDialog.AddTitle"),
    template: "skill-edit.hbs",
    context: {
      isNew: !skill,
      showLevel: Boolean(skill) && !defaultDefinition,
      name: skill?.name ?? "",
      level: skill?.level ?? 0,
      professional: Boolean(skill?.professional),
      description: skill?.description ?? "",
      allowProfessional,
      ...effectContext(skill?.effects, { skills }),
      labels: {
        name: game.i18n.localize("YAUS.SkillDialog.Name"),
        level: game.i18n.localize("YAUS.SkillDialog.Level"),
        levelHint: game.i18n.localize("YAUS.SkillDialog.LevelHint"),
        professional: game.i18n.localize("YAUS.SkillDialog.Professional"),
        description: game.i18n.localize("YAUS.SkillDialog.Description"),
        ...effectLabels()
      }
    },
    width: 560,
    render: bindEffectsEditor,
    collect: (form, data) => ({
      ...data,
      effects: collectEffects(form)
    })
  });
  if (!raw) return null;
  return {
    name: String(raw.name ?? "").trim(),
    professional: allowProfessional && checked(raw.professional),
    description: String(raw.description ?? ""),
    effects: raw.effects ?? []
  };
}

export async function openSkillRenameDialog(skill = null) {
  const raw = await inputDialog({
    title: game.i18n.localize("YAUS.SkillDialog.RenameTitle"),
    template: "skill-rename.hbs",
    context: {
      name: skill?.name ?? "",
      labels: {
        name: game.i18n.localize("YAUS.SkillDialog.Name"),
        hint: game.i18n.localize("YAUS.SkillDialog.RenameHint")
      }
    },
    width: 460
  });
  if (!raw) return null;
  return { name: String(raw.name ?? "").trim() };
}

export async function openFeatureDialog(feature = null, { isNew = !feature, skills = [] } = {}) {
  const raw = await inputDialog({
    title: game.i18n.localize(isNew ? "YAUS.FeatureDialog.AddTitle" : "YAUS.FeatureDialog.EditTitle"),
    template: "feature-edit.hbs",
    context: {
      isNew,
      name: feature?.name ?? "",
      kind: feature?.kind ?? "positive",
      isTemporary: (feature?.kind ?? "positive") === "temporary",
      description: feature?.description ?? "",
      icon: feature?.icon ?? "",
      addedOn: feature?.addedOn ?? "",
      removedOn: feature?.removedOn ?? "",
      kinds: [
        { id: "positive", label: game.i18n.localize("YAUS.FeatureKind.positive"), selected: (feature?.kind ?? "positive") === "positive" },
        { id: "negative", label: game.i18n.localize("YAUS.FeatureKind.negative"), selected: feature?.kind === "negative" },
        { id: "temporary", label: game.i18n.localize("YAUS.FeatureKind.temporary"), selected: feature?.kind === "temporary" }
      ],
      ...effectContext(feature?.effects, { skills }),
      labels: {
        name: game.i18n.localize("YAUS.FeatureDialog.Name"),
        kind: game.i18n.localize("YAUS.FeatureDialog.Kind"),
        description: game.i18n.localize("YAUS.FeatureDialog.Description"),
        icon: game.i18n.localize("YAUS.FeatureDialog.Icon"),
        iconHint: game.i18n.localize("YAUS.FeatureDialog.IconHint"),
        chooseIcon: game.i18n.localize("YAUS.FeatureDialog.ChooseIcon"),
        addedOn: game.i18n.localize("YAUS.FeatureDialog.AddedOn"),
        removedOn: game.i18n.localize("YAUS.FeatureDialog.RemovedOn"),
        ...effectLabels()
      }
    },
    width: 560,
    render: root => {
      bindEffectsEditor(root);
      bindFeatureEditor(root);
    },
    collect: (form, data) => ({
      ...data,
      effects: collectEffects(form)
    })
  });
  if (!raw) return null;
  return {
    name: String(raw.name ?? "").trim(),
    kind: String(raw.kind ?? "positive"),
    description: String(raw.description ?? ""),
    icon: String(raw.icon ?? ""),
    addedOn: String(raw.addedOn ?? ""),
    removedOn: String(raw.removedOn ?? ""),
    effects: raw.effects ?? []
  };
}

export async function openItemDialog(item = null, {
  skills = [],
  resources = [],
  actor = null
} = {}) {
  const definitions = getParameterDefinitions();
  const selectedType = item?.type ?? "misc";
  const selectedWeaponType = item?.weaponType ?? "meleeAgi";
  const selectedResourceId = String(item?.resourceId ?? "");
  const raw = await inputDialog({
    title: game.i18n.localize(item ? "YAUS.ItemDialog.EditTitle" : "YAUS.ItemDialog.AddTitle"),
    template: "item-edit.hbs",
    context: {
      isNew: !item,
      name: item?.name ?? "",
      type: selectedType,
      quantity: item?.quantity ?? 1,
      description: item?.description ?? "",
      img: item?.img ?? "",
      defense: item?.defense ?? 0,
      weaponType: selectedWeaponType,
      attackBonus: item?.attackBonus ?? 0,
      damage: item?.damage ?? "",
      specialParameter: item?.specialParameter ?? "",
      specialSkill: item?.specialSkill ?? "",
      resourceId: selectedResourceId,
      resourceCost: item?.resourceCost ?? 0,
      resourceOptions: resourceOptions(resources, actor).map(option => ({
        ...option,
        selected: option.id === selectedResourceId
      })),
      rangeEnabled: Boolean(item?.rangeEnabled),
      defaultRange: item?.defaultRange ?? "normal",
      defaultRangeOptions: defaultRangeOptions(item?.defaultRange),
      rangeBands: rangeBandsContext(item),
      critEnabled: Boolean(item?.critEnabled),
      critDamage: item?.critDamage ?? "",
      ...criticalEffectContext(item?.critEffects, item?.critMode),
      typeOptions: ITEM_TYPES.map(type => ({
        id: type,
        label: game.i18n.localize(`YAUS.ItemType.${type}`),
        selected: type === selectedType
      })),
      weaponTypeOptions: WEAPON_TYPES.map(type => ({
        id: type,
        label: game.i18n.localize(`YAUS.WeaponType.${type}`),
        selected: type === selectedWeaponType
      })),
      parameterOptions: definitions.map(definition => ({
        id: definition.id,
        label: `${parameterLabel(definition)} (${parameterAbbreviation(definition)})`,
        selected: definition.id === item?.specialParameter
      })),
      skillOptions: skills.map(skill => ({
        id: skill.id,
        name: skill.name,
        selected: skill.id === item?.specialSkill
      })),
      ...effectContext(item?.effects, { skills }),
      labels: {
        name: game.i18n.localize("YAUS.ItemDialog.Name"),
        type: game.i18n.localize("YAUS.ItemDialog.Type"),
        quantity: game.i18n.localize("YAUS.ItemDialog.Quantity"),
        description: game.i18n.localize("YAUS.ItemDialog.Description"),
        image: game.i18n.localize("YAUS.ItemDialog.Image"),
        chooseImage: game.i18n.localize("YAUS.ItemDialog.ChooseImage"),
        defense: game.i18n.localize("YAUS.ItemDialog.Defense"),
        defenseHint: game.i18n.localize("YAUS.ItemDialog.DefenseHint"),
        weaponType: game.i18n.localize("YAUS.ItemDialog.WeaponType"),
        attackBonus: game.i18n.localize("YAUS.ItemDialog.AttackBonus"),
        attackBonusHint: game.i18n.localize("YAUS.ItemDialog.AttackBonusHint"),
        damage: game.i18n.localize("YAUS.ItemDialog.Damage"),
        damageHint: game.i18n.localize("YAUS.ItemDialog.DamageHint"),
        specialParameter: game.i18n.localize("YAUS.ItemDialog.SpecialParameter"),
        specialSkill: game.i18n.localize("YAUS.ItemDialog.SpecialSkill"),
        noSkill: game.i18n.localize("YAUS.ItemDialog.NoSkillManual"),
        resource: game.i18n.localize("YAUS.ItemDialog.Resource"),
        resourceCost: game.i18n.localize("YAUS.ItemDialog.ResourceCost"),
        resourceCostHint: game.i18n.localize("YAUS.ItemDialog.ResourceCostHint"),
        noResource: game.i18n.localize("YAUS.ItemDialog.NoResource"),
        rangeModifiers: game.i18n.localize("YAUS.ItemDialog.RangeModifiers"),
        rangeModifiersHint: game.i18n.localize("YAUS.ItemDialog.RangeModifiersHint"),
        defaultRange: game.i18n.localize("YAUS.ItemDialog.DefaultRange"),
        defaultRangeHint: game.i18n.localize("YAUS.ItemDialog.DefaultRangeHint"),
        useRange: game.i18n.localize("YAUS.ItemDialog.UseRange"),
        disableRange: game.i18n.localize("YAUS.ItemDialog.DisableRange"),
        rangeModifier: game.i18n.localize("YAUS.ItemDialog.RangeModifier"),
        critical: game.i18n.localize("YAUS.Critical.Label"),
        criticalEnabled: game.i18n.localize("YAUS.Critical.Enabled"),
        criticalMode: game.i18n.localize("YAUS.Critical.Mode"),
        criticalDamage: game.i18n.localize("YAUS.Critical.Damage"),
        criticalEffects: game.i18n.localize("YAUS.Critical.Effects"),
        addCriticalEffect: game.i18n.localize("YAUS.Critical.AddEffectButton"),
        removeCriticalEffect: game.i18n.localize("YAUS.Critical.RemoveEffect"),
        ...effectLabels()
      }
    },
    width: 640,
    render: root => {
      bindEffectsEditor(root);
      bindCritEffectsEditor(root);
      bindCriticalEditor(root);
      bindItemEditor(root);
      bindResourceEditor(root);
    },
    collect: (form, data) => ({
      ...data,
      effects: collectEffects(form),
      critEffects: collectCritEffects(form)
    })
  });
  if (!raw) return null;
  return {
    name: String(raw.name ?? "").trim(),
    type: String(raw.type ?? "misc"),
    quantity: Number(raw.quantity ?? 1),
    description: String(raw.description ?? ""),
    img: String(raw.img ?? ""),
    defense: Number(raw.defense ?? 0),
    weaponType: String(raw.weaponType ?? "meleeAgi"),
    attackBonus: Number(raw.attackBonus ?? 0),
    damage: String(raw.damage ?? "").trim(),
    specialParameter: String(raw.specialParameter ?? ""),
    specialSkill: String(raw.specialSkill ?? ""),
    resourceId: String(raw.resourceId ?? ""),
    resourceCost: Number(raw.resourceCost ?? 0),
    rangeEnabled: checked(raw.rangeEnabled),
    defaultRange: String(raw.defaultRange ?? "normal"),
    rangeModifiers: Object.fromEntries(RANGE_BANDS.map(band => [
      band.id,
      Number(raw[rangeFieldName(band.id, "rangeModifier")] ?? 0)
    ])),
    rangeDisabled: Object.fromEntries(RANGE_BANDS.map(band => [
      band.id,
      checked(raw[rangeFieldName(band.id, "rangeDisabled")])
    ])),
    critEnabled: checked(raw.critEnabled),
    critMode: CRIT_MODES.includes(raw.critMode) ? raw.critMode : "doubleDamage",
    critEffects: raw.critEffects ?? [],
    critDamage: String(raw.critDamage ?? "").trim(),
    effects: raw.effects ?? []
  };
}

export async function openAttackDialog(attack = null, {
  skills = [],
  resources = [],
  actor = null
} = {}) {
  const definitions = getParameterDefinitions();
  const selectedResourceId = String(attack?.resourceId ?? "");
  const raw = await inputDialog({
    title: game.i18n.localize(attack ? "YAUS.AttackDialog.EditTitle" : "YAUS.AttackDialog.AddTitle"),
    template: "attack-edit.hbs",
    context: {
      isNew: !attack,
      name: attack?.name ?? "",
      attackBonus: attack?.attackBonus ?? 0,
      damage: attack?.damage ?? "",
      description: attack?.description ?? "",
      specialParameter: attack?.specialParameter ?? "",
      specialSkill: attack?.specialSkill ?? "",
      resourceId: selectedResourceId,
      resourceCost: attack?.resourceCost ?? 0,
      rangeEnabled: Boolean(attack?.rangeEnabled),
      defaultRange: attack?.defaultRange ?? "normal",
      defaultRangeOptions: defaultRangeOptions(attack?.defaultRange),
      rangeBands: rangeBandsContext(attack),
      critEnabled: Boolean(attack?.critEnabled),
      critDamage: attack?.critDamage ?? "",
      ...criticalEffectContext(attack?.critEffects, attack?.critMode),
      resourceOptions: resourceOptions(resources, actor).map(option => ({
        ...option,
        selected: option.id === selectedResourceId
      })),
      parameterOptions: definitions.map(definition => ({
        id: definition.id,
        label: `${parameterLabel(definition)} (${parameterAbbreviation(definition)})`,
        selected: definition.id === attack?.specialParameter
      })),
      skillOptions: skills.map(skill => ({
        id: skill.id,
        name: skill.name,
        selected: skill.id === attack?.specialSkill
      })),
      labels: {
        name: game.i18n.localize("YAUS.ItemDialog.Name"),
        parameter: game.i18n.localize("YAUS.ItemDialog.SpecialParameter"),
        skill: game.i18n.localize("YAUS.ItemDialog.SpecialSkill"),
        noSkill: game.i18n.localize("YAUS.ItemDialog.NoSkill"),
        attackBonus: game.i18n.localize("YAUS.ItemDialog.AttackBonus"),
        damage: game.i18n.localize("YAUS.ItemDialog.Damage"),
        damageHint: game.i18n.localize("YAUS.ItemDialog.DamageHint"),
        description: game.i18n.localize("YAUS.ItemDialog.Description"),
        resource: game.i18n.localize("YAUS.AttackDialog.Resource"),
        resourceCost: game.i18n.localize("YAUS.AttackDialog.ResourceCost"),
        resourceCostHint: game.i18n.localize("YAUS.AttackDialog.ResourceCostHint"),
        noResource: game.i18n.localize("YAUS.AttackDialog.NoResource"),
        rangeModifiers: game.i18n.localize("YAUS.ItemDialog.RangeModifiers"),
        rangeModifiersHint: game.i18n.localize("YAUS.ItemDialog.RangeModifiersHint"),
        defaultRange: game.i18n.localize("YAUS.ItemDialog.DefaultRange"),
        defaultRangeHint: game.i18n.localize("YAUS.ItemDialog.DefaultRangeHint"),
        useRange: game.i18n.localize("YAUS.ItemDialog.UseRange"),
        disableRange: game.i18n.localize("YAUS.ItemDialog.DisableRange"),
        rangeModifier: game.i18n.localize("YAUS.ItemDialog.RangeModifier"),
        critical: game.i18n.localize("YAUS.Critical.Label"),
        criticalEnabled: game.i18n.localize("YAUS.Critical.Enabled"),
        criticalMode: game.i18n.localize("YAUS.Critical.Mode"),
        criticalDamage: game.i18n.localize("YAUS.Critical.Damage"),
        criticalEffects: game.i18n.localize("YAUS.Critical.Effects"),
        addCriticalEffect: game.i18n.localize("YAUS.Critical.AddEffectButton"),
        removeCriticalEffect: game.i18n.localize("YAUS.Critical.RemoveEffect")
      }
    },
    width: 560,
    render: root => {
      bindCritEffectsEditor(root);
      bindCriticalEditor(root);
      bindResourceEditor(root);
      bindRangeEditor(root);
    },
    collect: (form, data) => ({
      ...data,
      critEffects: collectCritEffects(form)
    })
  });
  if (!raw) return null;
  return {
    name: String(raw.name ?? "").trim(),
    attackBonus: Number(raw.attackBonus ?? 0),
    damage: String(raw.damage ?? "").trim(),
    description: String(raw.description ?? ""),
    specialParameter: String(raw.specialParameter ?? ""),
    specialSkill: String(raw.specialSkill ?? ""),
    resourceId: String(raw.resourceId ?? ""),
    resourceCost: Number(raw.resourceCost ?? 0),
    rangeEnabled: checked(raw.rangeEnabled),
    defaultRange: String(raw.defaultRange ?? "normal"),
    rangeModifiers: Object.fromEntries(RANGE_BANDS.map(band => [
      band.id,
      Number(raw[rangeFieldName(band.id, "rangeModifier")] ?? 0)
    ])),
    rangeDisabled: Object.fromEntries(RANGE_BANDS.map(band => [
      band.id,
      checked(raw[rangeFieldName(band.id, "rangeDisabled")])
    ])),
    critEnabled: checked(raw.critEnabled),
    critMode: CRIT_MODES.includes(raw.critMode) ? raw.critMode : "doubleDamage",
    critEffects: raw.critEffects ?? [],
    critDamage: String(raw.critDamage ?? "").trim()
  };
}

export async function confirmDelete(title, message) {
  return foundry.applications.api.DialogV2.confirm({
    classes: ["dialog", "yaus-confirm"],
    window: { title },
    content: `<p>${foundry.utils.escapeHTML(message)}</p>`
  });
}
