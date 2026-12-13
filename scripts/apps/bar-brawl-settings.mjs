import { NPC_ACTOR_TYPES, SYSTEM_ID } from "../config.mjs";
import {
  BAR_BRAWL_ACTOR_TYPES,
  DEFAULT_DISPLAY_BARS,
  barMapFromArray,
  defaultBar,
  nextBarId,
  normalizeBarMap,
  normalizePreset
} from "../helpers/bar-brawl.mjs";
import { getBarBrawlDefaults, setBarBrawlDefaults } from "../settings.mjs";
import { friendlyAttributeLabel } from "../helpers/bar-brawl-attributes.mjs";
import { notifyError } from "../services/actor-state.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const TAB_IDS = Object.freeze(["visibility", "position", "value", "display"]);

function displayModeChoices(selected) {
  return [
    { value: CONST.TOKEN_DISPLAY_MODES.NONE, label: "TOKEN.DISPLAY_NONE" },
    { value: CONST.TOKEN_DISPLAY_MODES.CONTROL, label: "TOKEN.DISPLAY_CONTROL" },
    { value: CONST.TOKEN_DISPLAY_MODES.OWNER_HOVER, label: "TOKEN.DISPLAY_OWNER_HOVER" },
    { value: CONST.TOKEN_DISPLAY_MODES.HOVER, label: "TOKEN.DISPLAY_HOVER" },
    { value: CONST.TOKEN_DISPLAY_MODES.OWNER, label: "TOKEN.DISPLAY_OWNER" },
    { value: CONST.TOKEN_DISPLAY_MODES.ALWAYS, label: "TOKEN.DISPLAY_ALWAYS" }
  ].map(option => ({
    ...option,
    label: game.i18n.localize(option.label),
    selected: Number(selected) === option.value
  }));
}

function unique(values) {
  return Array.from(new Set(values.filter(value => value !== undefined && value !== null && value !== "")));
}

function customResourceChoices(actorType, barGroup, valueGroup) {
  const actors = game.actors.filter(actor => {
    return actorType === "npc"
      ? NPC_ACTOR_TYPES.includes(actor.type)
      : actor.type === actorType;
  });
  const resourceCount = actors.reduce(
    (maximum, actor) => Math.max(maximum, actor.system.customResources?.length ?? 0),
    0
  );
  const count = Math.max(resourceCount, 4);
  const choices = [];
  for (let index = 0; index < count; index += 1) {
    const names = unique(actors.map(actor => actor.system.customResources?.[index]?.name));
    const label = game.i18n.format("YAUS.BarBrawl.ResourceIndex", { index: index + 1 });
    const suffix = names.length ? ` — ${names.join(", ")}` : "";
    choices.push({
      group: barGroup,
      value: `customResources.${index}`,
      label: `${label}${suffix}`
    });
    choices.push({
      group: valueGroup,
      value: `customResources.${index}.value`,
      label: `${label}${suffix} (${game.i18n.localize("YAUS.BarBrawl.ValueOnly")})`
    });
  }
  return choices;
}

function attributeChoices(actorType) {
  const TokenDocument = foundry.utils.getDocumentClass("Token");
  const model = CONFIG.Actor.dataModels[actorType];
  const attributes = TokenDocument.getTrackedAttributes(model);
  const choices = TokenDocument.getTrackedAttributeChoices(attributes);
  const barGroup = game.i18n.localize("TOKEN.BarAttributes");
  const valueGroup = game.i18n.localize("TOKEN.BarValues");
  return [
    ...choices.map(choice => ({
      ...choice,
      label: friendlyAttributeLabel(choice.value, choice.label)
    })),
    ...customResourceChoices(actorType, barGroup, valueGroup)
  ];
}

function barAttributeLabel(attribute, fallback) {
  const match = /^customResources\.(\d+)(\.value)?$/.exec(String(attribute ?? ""));
  if (match) {
    const label = game.i18n.format("YAUS.BarBrawl.ResourceIndex", {
      index: Number(match[1]) + 1
    });
    return match[2]
      ? `${label} (${game.i18n.localize("YAUS.BarBrawl.ValueOnly")})`
      : label;
  }
  return friendlyAttributeLabel(attribute, fallback);
}

function sectionDefaults(type) {
  const saved = getBarBrawlDefaults();
  if (saved?.[type]) return normalizePreset(saved[type]);
  const moduleBars = game.modules.get("barbrawl")?.api?.getDefaultBars?.(type, false);
  if (moduleBars && Object.keys(moduleBars).length) {
    return normalizePreset({ bars: moduleBars });
  }
  return normalizePreset(null);
}

export class YausBarBrawlSettingsApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "yaus-bar-brawl-settings",
    tag: "form",
    classes: ["yaus", "settings-app", "bar-brawl-settings-app", "standard-form"],
    position: { width: 860, height: 780 },
    window: {
      title: "YAUS.BarBrawl.Menu.Name",
      resizable: true
    },
    form: {
      handler: YausBarBrawlSettingsApp._onSubmit,
      submitOnChange: false,
      closeOnSubmit: false
    },
    actions: {
      addBar: YausBarBrawlSettingsApp._onAddBar,
      deleteBar: YausBarBrawlSettingsApp._onDeleteBar,
      moveBarOut: YausBarBrawlSettingsApp._onMoveBarOut,
      moveBarIn: YausBarBrawlSettingsApp._onMoveBarIn,
      saveDefaults: YausBarBrawlSettingsApp._onSaveDefaults,
      applyDefaults: YausBarBrawlSettingsApp._onApplyDefaults
    }
  };

  static PARTS = {
    form: {
      template: `systems/${SYSTEM_ID}/templates/apps/bar-brawl-settings.hbs`
    }
  };

  _sections = null;

  _loadSections() {
    this._sections = Object.fromEntries(BAR_BRAWL_ACTOR_TYPES.map(definition => {
      const preset = sectionDefaults(definition.type);
      const bars = normalizeBarMap(preset.bars);
      const bar1 = bars.find(bar => bar.id === "bar1");
      const bar2 = bars.find(bar => bar.id === "bar2");
      return [definition.id, {
        id: definition.id,
        type: definition.type,
        labelKey: definition.labelKey,
        label: game.i18n.localize(definition.labelKey),
        prefix: definition.id,
        barsGroup: `${definition.id}-bars`,
        barGroup: `${definition.id}-bar`,
        displayBars: preset.displayBars,
        nativeBar1: preset.nativeBar1
          || (bar1 && bar1.attribute !== "custom" ? bar1.attribute : ""),
        nativeBar2: preset.nativeBar2
          || (bar2 && bar2.attribute !== "custom" ? bar2.attribute : ""),
        bars,
        activeBar: bars[0]?.id ?? null,
        activeTab: "visibility"
      }];
    }));
  }

  _syncActiveTabs() {
    for (const section of Object.values(this._sections ?? {})) {
      const activeBar = this.tabGroups?.[section.barsGroup];
      if (activeBar && section.bars.some(bar => bar.id === activeBar)) {
        section.activeBar = activeBar;
      }
      if (!section.bars.some(bar => bar.id === section.activeBar)) {
        section.activeBar = section.bars[0]?.id ?? null;
      }
      const activeTab = this.tabGroups?.[section.barGroup];
      if (TAB_IDS.includes(activeTab)) section.activeTab = activeTab;
    }
  }

  _syncSectionsFromForm() {
    if (!this.form) return;
    const formData = new foundry.applications.ux.FormDataExtended(this.form);
    const expanded = foundry.utils.expandObject(formData.object);
    for (const section of Object.values(this._sections ?? {})) {
      const data = expanded[section.id];
      if (!data) continue;
      const native = data.native ?? {};
      if (native.displayBars !== undefined) {
        section.displayBars = Number(native.displayBars);
      }
      if (native.bar1 !== undefined) section.nativeBar1 = String(native.bar1 ?? "");
      if (native.bar2 !== undefined) section.nativeBar2 = String(native.bar2 ?? "");

      const barCount = Number(data.barCount);
      const resourceBars = data.flags?.barbrawl?.resourceBars;
      if (resourceBars && typeof resourceBars === "object") {
        section.bars = normalizeBarMap(resourceBars);
      } else if (barCount === 0) {
        section.bars = [];
      }
    }
  }

  _presetForSection(section) {
    let bars = normalizeBarMap(section.bars);
    let nativeBar1 = String(section.nativeBar1 ?? "");
    let nativeBar2 = String(section.nativeBar2 ?? "");

    const syncNative = (id, attribute) => {
      let bar = bars.find(entry => entry.id === id);
      if (attribute) {
        if (!bar) {
          bar = defaultBar(id, attribute, { order: bars.length });
          bars.push(bar);
        } else {
          bar.attribute = attribute;
        }
        return attribute;
      }
      if (bar && bar.attribute !== "custom") return bar.attribute;
      return "";
    };

    nativeBar1 = syncNative("bar1", nativeBar1);
    nativeBar2 = syncNative("bar2", nativeBar2);
    bars = normalizeBarMap(Object.fromEntries(bars.map(bar => [bar.id, bar])));

    return {
      displayBars: Number.isFinite(Number(section.displayBars))
        ? Number(section.displayBars)
        : DEFAULT_DISPLAY_BARS,
      nativeBar1,
      nativeBar2,
      bars: barMapFromArray(bars)
    };
  }

  _barCard(sectionId, barId) {
    return this.element?.querySelector(
      `[data-section="${sectionId}"] [data-bar-card="${barId}"]`
    ) ?? null;
  }

  _refreshBarValueInputs(sectionId, barId) {
    const card = this._barCard(sectionId, barId);
    if (!card) return;
    const attribute = card.querySelector("select[data-bar-attribute]")?.value ?? "custom";
    const valueInput = card.querySelector("input.bar-value");
    const maxInput = card.querySelector("input.bar-max");
    if (!valueInput || !maxInput) return;
    if (attribute === "custom") {
      valueInput.removeAttribute("disabled");
      if (maxInput.value === "") maxInput.value = valueInput.value;
    } else {
      valueInput.setAttribute("disabled", "");
    }
    maxInput.removeAttribute("disabled");
  }

  _onRender(context, options) {
    super._onRender(context, options);
    for (const section of Object.values(this._sections ?? {})) {
      for (const bar of section.bars) this._refreshBarValueInputs(section.id, bar.id);

      for (const select of this.element.querySelectorAll(
        `[data-section="${section.id}"] select[data-native-bar]`
      )) {
        select.addEventListener("change", () => {
          this._syncSectionsFromForm();
          const current = this._sections[section.id];
          if (!current) return;
          if (select.dataset.nativeBar === "bar1") current.nativeBar1 = select.value;
          else current.nativeBar2 = select.value;
          const bar = current.bars.find(entry => entry.id === select.dataset.nativeBar);
          if (bar && select.value) bar.attribute = select.value;
          void this.render();
        });
      }

      for (const select of this.element.querySelectorAll(
        `[data-section="${section.id}"] select[data-bar-attribute]`
      )) {
        select.addEventListener("change", () => {
          this._syncSectionsFromForm();
          const current = this._sections[section.id];
          const bar = current?.bars.find(entry => entry.id === select.dataset.barId);
          if (!bar) return;
          bar.attribute = select.value;
          if (select.dataset.barId === "bar1") {
            current.nativeBar1 = select.value === "custom" ? "" : select.value;
          } else if (select.dataset.barId === "bar2") {
            current.nativeBar2 = select.value === "custom" ? "" : select.value;
          }
          void this.render();
        });
      }
    }
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    if (!this._sections) this._loadSections();
    this._syncActiveTabs();
    const labels = {
      nativeSection: game.i18n.localize("YAUS.BarBrawl.NativeSection"),
      nativeHint: game.i18n.localize("YAUS.BarBrawl.NativeHint"),
      displayBars: game.i18n.localize("YAUS.BarBrawl.DisplayBars"),
      bar1: game.i18n.localize("YAUS.BarBrawl.NativeBar1"),
      bar2: game.i18n.localize("YAUS.BarBrawl.NativeBar2"),
      barBrawlSection: game.i18n.localize("YAUS.BarBrawl.BarBrawlSection"),
      barBrawlHint: game.i18n.localize("YAUS.BarBrawl.BarBrawlHint"),
      addBar: game.i18n.localize("YAUS.BarBrawl.AddBar"),
      noBars: game.i18n.localize("YAUS.BarBrawl.NoBars"),
      save: game.i18n.localize("YAUS.BarBrawl.Save"),
      apply: game.i18n.localize("YAUS.BarBrawl.ApplyExisting"),
      saveHint: game.i18n.localize("YAUS.BarBrawl.SaveHint"),
      applyHint: game.i18n.localize("YAUS.BarBrawl.ApplyHint"),
      customAttribute: game.i18n.localize("YAUS.BarBrawl.CustomAttribute"),
      removeBar: game.i18n.localize("YAUS.BarBrawl.RemoveBar")
    };

    const sections = BAR_BRAWL_ACTOR_TYPES.map(definition => {
      const section = this._sections[definition.id];
      const attributes = attributeChoices(definition.type);
      const bars = section.bars.map(bar => ({
        ...bar,
        tabLabel: bar.label || (bar.attribute === "custom"
          ? labels.customAttribute
          : barAttributeLabel(bar.attribute, bar.attribute))
      }));
      return {
        ...section,
        bars,
        label: game.i18n.localize(definition.labelKey),
        hint: game.i18n.localize(definition.id === "character"
          ? "YAUS.BarBrawl.PlayerHint"
          : "YAUS.BarBrawl.NpcHint"),
        barAttributes: [
          { value: "custom", label: labels.customAttribute },
          ...attributes
        ],
        nativeAttributes: [
          { value: "", label: game.i18n.localize("COMMON.None") },
          ...attributes
        ],
        displayModes: displayModeChoices(section.displayBars)
      };
    });

    return {
      ...context,
      sections,
      labels,
      constants: {
        positions: {
          "top-inner": "barbrawl.position.top-inner",
          "top-outer": "barbrawl.position.top-outer",
          "bottom-inner": "barbrawl.position.bottom-inner",
          "bottom-outer": "barbrawl.position.bottom-outer",
          "left-inner": "barbrawl.position.left-inner",
          "left-outer": "barbrawl.position.left-outer",
          "right-inner": "barbrawl.position.right-inner",
          "right-outer": "barbrawl.position.right-outer"
        },
        styles: {
          user: "barbrawl.textStyle.user",
          none: "barbrawl.textStyle.none",
          fraction: "barbrawl.textStyle.fraction",
          percent: "barbrawl.textStyle.percent"
        }
      }
    };
  }

  static async _onSubmit(event) {
    event.preventDefault();
  }

  static async _onAddBar(event, target) {
    event.preventDefault();
    this._syncSectionsFromForm();
    this._syncActiveTabs();
    const section = this._sections[target.dataset.section];
    if (!section) return;
    const id = nextBarId(section.bars);
    section.bars.push(defaultBar(id, "custom", { order: section.bars.length }));
    section.activeBar = id;
    section.activeTab = "visibility";
    this.tabGroups[section.barsGroup] = id;
    this.tabGroups[section.barGroup] = "visibility";
    await this.render();
  }

  static async _onDeleteBar(event, target) {
    event.preventDefault();
    this._syncSectionsFromForm();
    this._syncActiveTabs();
    const section = this._sections[target.dataset.section];
    if (!section) return;
    section.bars = section.bars.filter(bar => bar.id !== target.dataset.barId);
    if (target.dataset.barId === "bar1") section.nativeBar1 = "";
    if (target.dataset.barId === "bar2") section.nativeBar2 = "";
    section.bars.forEach((bar, index) => { bar.order = index; });
    if (!section.bars.some(bar => bar.id === section.activeBar)) {
      section.activeBar = section.bars[0]?.id ?? null;
    }
    await this.render();
  }

  static async _onMoveBarOut(event, target) {
    event.preventDefault();
    this._syncSectionsFromForm();
    this._syncActiveTabs();
    const section = this._sections[target.dataset.section];
    if (!section) return;
    const index = section.bars.findIndex(bar => bar.id === target.dataset.barId);
    if (index <= 0) return;
    [section.bars[index - 1], section.bars[index]] = [section.bars[index], section.bars[index - 1]];
    section.bars.forEach((bar, position) => { bar.order = position; });
    await this.render();
  }

  static async _onMoveBarIn(event, target) {
    event.preventDefault();
    this._syncSectionsFromForm();
    this._syncActiveTabs();
    const section = this._sections[target.dataset.section];
    if (!section) return;
    const index = section.bars.findIndex(bar => bar.id === target.dataset.barId);
    if (index < 0 || index >= section.bars.length - 1) return;
    [section.bars[index], section.bars[index + 1]] = [section.bars[index + 1], section.bars[index]];
    section.bars.forEach((bar, position) => { bar.order = position; });
    await this.render();
  }

  static async _onSaveDefaults(event, target) {
    event.preventDefault();
    try {
      this._syncSectionsFromForm();
      this._syncActiveTabs();
      const section = this._sections[target.dataset.section];
      if (!section) return;
      const preset = this._presetForSection(section);
      const defaults = foundry.utils.deepClone(getBarBrawlDefaults());
      defaults[section.type] = preset;
      await setBarBrawlDefaults(defaults);

      try {
        const brawlDefaults = foundry.utils.deepClone(
          game.settings.get("barbrawl", "defaultTypeResources") ?? {}
        );
        brawlDefaults[section.type] = preset.bars;
        await game.settings.set("barbrawl", "defaultTypeResources", brawlDefaults);
      } catch (error) {
        console.warn("YAUS | Failed to mirror the preset into Bar Brawl defaults", error);
      }

      section.displayBars = preset.displayBars;
      section.nativeBar1 = preset.nativeBar1;
      section.nativeBar2 = preset.nativeBar2;
      section.bars = normalizeBarMap(preset.bars);
      ui.notifications.info(game.i18n.format("YAUS.BarBrawl.Saved", { type: section.label }));
      await this.render();
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onApplyDefaults(event, target) {
    event.preventDefault();
    try {
      this._syncSectionsFromForm();
      this._syncActiveTabs();
      const section = this._sections[target.dataset.section];
      if (!section) return;
      const preset = this._presetForSection(section);
      const actors = game.actors.filter(actor => {
        return section.type === "npc"
          ? NPC_ACTOR_TYPES.includes(actor.type)
          : actor.type === section.type;
      });
      if (!actors.length) {
        ui.notifications.warn(game.i18n.format("YAUS.BarBrawl.NoActors", { type: section.label }));
        return;
      }

      const update = {
        "prototypeToken.flags.barbrawl.resourceBars": preset.bars,
        "prototypeToken.flags.barbrawl.replaceBars": true,
        "prototypeToken.bar1.attribute": preset.nativeBar1 || null,
        "prototypeToken.bar2.attribute": preset.nativeBar2 || null
      };
      if (Number.isFinite(preset.displayBars)) update["prototypeToken.displayBars"] = preset.displayBars;

      for (const actor of actors) {
        await actor.update(foundry.utils.deepClone(update), { diff: false });
      }

      const actorIds = new Set(actors.map(actor => actor.id));
      for (const scene of game.scenes) {
        const tokens = scene.tokens.filter(token => actorIds.has(token.actorId) && token.object);
        if (!tokens.length) continue;
        const tokenUpdate = {
          "flags.barbrawl.resourceBars": preset.bars,
          "flags.barbrawl.replaceBars": true,
          "bar1.attribute": preset.nativeBar1 || null,
          "bar2.attribute": preset.nativeBar2 || null
        };
        if (Number.isFinite(preset.displayBars)) tokenUpdate.displayBars = preset.displayBars;
        await scene.updateEmbeddedDocuments(
          "Token",
          tokens.map(token => ({ _id: token.id, ...foundry.utils.deepClone(tokenUpdate) })),
          { diff: false }
        );
      }

      ui.notifications.info(game.i18n.format("YAUS.BarBrawl.Applied", {
        count: actors.length,
        type: section.label
      }));
    } catch (error) {
      notifyError(error);
    }
  }
}
