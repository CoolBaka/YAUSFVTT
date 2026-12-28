import { activateVitalMeters, attackCaption, customMeterStyle, fateMarks, meterStyle } from "../helpers/case-file.mjs";
import {
  MAX_BORDER_WIDTH,
  MAX_SKILL_LEVEL,
  OBSERVER_SHEET_TABS,
  SYSTEM_ID,
  isNpcActorType
} from "../config.mjs";
import {
  BASE_PARAMETER_MAX,
  parameterMaximum,
  parameterMinimum,
  readParameterValue
} from "../rules/parameters.mjs";
import {
  parameterStepCost,
  parameterStepRefund,
  skillStepCost,
  skillStepRefund,
  skillTotalCost,
  PHASES
} from "../rules/advancement.mjs";
import {
  npcPoolTotal,
  randomizeNpcParameters
} from "../rules/npc-random.mjs";
import {
  ACTOR_SKILLS_DISPLAY_MODES,
  getActorSkillsDisplay,
  getAdvancementMultiplier,
  getItemTypeIcons,
  getMaxEquippedArmor,
  getNpcPoolOffsets,
  getInterfaceStyle,
  getParameterDefinitions,
  getParameterLimit,
  getProfessionalSkillLimit
} from "../settings.mjs";
import {
  parameterAbbreviation,
  parameterLabel
} from "../helpers/parameters.mjs";
import { resolveBiographyPlaceholders } from "../helpers/biography.mjs";
import {
  cycleWildcardTokenImage,
  getWildcardTokenImages,
  isWildcardTokenSource,
  resolveDisplayTokenImage,
  tokenHudWildcardActive
} from "../helpers/token-wildcard.mjs";
import {
  actorAppearance,
  actorThemePath,
  fontOptionsContext,
  hexToRgba,
  themeFromForm
} from "../helpers/theme.mjs";
import {
  summarizeEffects
} from "../helpers/effects.mjs";
import {
  collectEffectSources,
  collectSkillEffectTotals,
  effectiveSkillLevel
} from "../rules/effects.mjs";
import { sortedResourceEntries, resourceMaxMode, resourceMaxSource } from "../helpers/resources.mjs";
import { normalizeEquippedOrder } from "../helpers/equipment-order.mjs";
import {
  COLOR_THEME_PRESETS,
  colorThemePresetOptions
} from "../helpers/color-presets.mjs";
import {
  customAttackData,
  fistsAttackData,
  itemTypeIcon,
  itemTypeLabel,
  weaponAttackData
} from "../helpers/items.mjs";
import {
  applyNpcRandomization,
  confirmCreation,
  decreaseParameter,
  decreaseSkill,
  deleteSkill,
  increaseParameter,
  increaseSkill,
  reorderSkill,
  renameDefaultSkill,
  updateSkill,
  addSkill
} from "../services/actor-advancement.mjs";
import {
  addAttack,
  addFeature,
  addItem,
  addResource,
  deleteAttack,
  deleteFeature,
  deleteItem,
  deleteResource,
  reorderEquippedRow,
  reorderFeature,
  reorderInventoryItem,
  reorderResource,
  sortInventory,
  toggleItemEquipped,
  updateAttack,
  updateFeature,
  updateItem,
  updateResource
} from "../services/actor-content.mjs";
import {
  currentPhase,
  notifyError,
  professionalCount
} from "../services/actor-state.mjs";
import {
  confirmDelete,
  openAttackDialog,
  openFeatureDialog,
  openItemDialog,
  openResourceDialog,
  openSkillDialog,
  openSkillRenameDialog
} from "../apps/form-dialogs.mjs";
import { openItemViewer } from "../apps/item-viewer.mjs";
import { actionOverlay } from "../apps/action-overlay.mjs";
import { YausFateSpendingDialog } from "../apps/fate-spending-dialog.mjs";
import {
  actorInjuryCheck,
  actorInjuryThreshold,
  actorStressState,
  stressWarningMessage
} from "../helpers/actor-conditions.mjs";
import { refillFate } from "../services/resources.mjs";
import {
  handleInventoryTransferData,
  readInventoryDragData
} from "../services/item-transfer.mjs";
import { YausRollDialog } from "../apps/roll-dialog.mjs";
import { YausGmEditor } from "../apps/gm-editor.mjs";
import { YausSettingsApp } from "../apps/settings-app.mjs";
import { YausActorSheetConfig } from "../apps/actor-sheet-config.mjs";

const { ActorSheetV2 } = foundry.applications.sheets;
const { HandlebarsApplicationMixin } = foundry.applications.api;

const FEATURE_KIND_ICONS = Object.freeze({
  positive: "fa-solid fa-plus",
  negative: "fa-solid fa-minus",
  temporary: "fa-solid fa-clock"
});

const OBSERVER_TABS = new Set(OBSERVER_SHEET_TABS);

function featureIconUrl(icon) {
  const value = String(icon ?? "").trim();
  if (!value) return "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return value;
  try {
    const route = foundry.utils.getRoute?.(value) ?? value;
    return new URL(route, window.location.origin).href;
  } catch {
    return value;
  }
}

function signedValue(value) {
  const number = Number(value) || 0;
  if (number > 0) return `+${number}`;
  if (number < 0) return `−${Math.abs(number)}`;
  return "0";
}

export class YausActorSheet extends HandlebarsApplicationMixin(ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["yaus", "actor-sheet"],
    position: { width: 780, height: 760 },
    window: {
      resizable: true
    },
    form: {
      submitOnChange: true,
      closeOnSubmit: false
    },
    actions: {
      increaseParameter: YausActorSheet._onIncreaseParameter,
      decreaseParameter: YausActorSheet._onDecreaseParameter,
      rollParameter: YausActorSheet._onRollParameter,
      addSkill: YausActorSheet._onAddSkill,
      editSkill: YausActorSheet._onEditSkill,
      renameDefaultSkill: YausActorSheet._onRenameDefaultSkill,
      showSkillDescription: YausActorSheet._onShowSkillDescription,
      deleteSkill: YausActorSheet._onDeleteSkill,
      increaseSkill: YausActorSheet._onIncreaseSkill,
      decreaseSkill: YausActorSheet._onDecreaseSkill,
      rollSkill: YausActorSheet._onRollSkill,
      addFeature: YausActorSheet._onAddFeature,
      editFeature: YausActorSheet._onEditFeature,
      deleteFeature: YausActorSheet._onDeleteFeature,
      showFeatureDescription: YausActorSheet._onShowFeatureDescription,
      toggleFeaturesCollapsed: YausActorSheet._onToggleFeaturesCollapsed,
      addResource: YausActorSheet._onAddResource,
      editResource: YausActorSheet._onEditResource,
      deleteResource: YausActorSheet._onDeleteResource,
      addItem: YausActorSheet._onAddItem,
      sortInventory: YausActorSheet._onSortInventory,
      editItem: YausActorSheet._onEditItem,
      deleteItem: YausActorSheet._onDeleteItem,
      viewItem: YausActorSheet._onViewItem,
      toggleItemEquipped: YausActorSheet._onToggleItemEquipped,
      addAttack: YausActorSheet._onAddAttack,
      editAttack: YausActorSheet._onEditAttack,
      deleteAttack: YausActorSheet._onDeleteAttack,
      rollCustomAttack: YausActorSheet._onRollCustomAttack,
      rollWeapon: YausActorSheet._onRollWeapon,
      rollFists: YausActorSheet._onRollFists,
      toggleEquippedCollapsed: YausActorSheet._onToggleEquippedCollapsed,
      confirmCreation: YausActorSheet._onConfirmCreation,
      randomizeNpc: YausActorSheet._onRandomizeNpc,
      confirmNpcRandom: YausActorSheet._onConfirmNpcRandom,
      editBiography: YausActorSheet._onEditBiography,
      confirmBiography: YausActorSheet._onConfirmBiography,
      applyTheme: YausActorSheet._onApplyTheme,
      resetTheme: YausActorSheet._onResetTheme,
      editPortrait: YausActorSheet._onEditPortrait,
      editToken: YausActorSheet._onEditToken,
      cycleTokenImage: YausActorSheet._onCycleTokenImage,
      configurePrototypeToken: YausActorSheet._onConfigurePrototypeToken,
      configureSheet: YausActorSheet._onConfigureSheet,
      increaseExperience: YausActorSheet._onIncreaseExperience,
      decreaseExperience: YausActorSheet._onDecreaseExperience,
      openFateSpending: YausActorSheet._onOpenFateSpending,
      refillFate: YausActorSheet._onRefillFate,
      openGmEditor: YausActorSheet._onOpenGmEditor,
      openSettings: YausActorSheet._onOpenSettings
    }
  };

  static TABS = {
    primary: {
      initial: "main",
      labelPrefix: "YAUS.Tabs",
      tabs: [
        { id: "main", icon: "fa-solid fa-house" },
        { id: "inventory", icon: "fa-solid fa-suitcase" },
        { id: "resources", icon: "fa-solid fa-layer-group" },
        { id: "biography", icon: "fa-solid fa-book-open" },
        { id: "settings", icon: "fa-solid fa-gear" }
      ]
    }
  };

  static PARTS = {
    sheet: {
      template: `systems/${SYSTEM_ID}/templates/actors/actor-sheet.hbs`,
      scrollable: [".sheet-body"]
    }
  };

  static label = "YAUS.ActorSheet";

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const actor = this.actor;
    const system = actor.system;
    const definitions = getParameterDefinitions();
    const multiplier = getAdvancementMultiplier();
    const phase = currentPhase(actor);
    const isNpc = isNpcActorType(actor.type);
    const biographyHTML = await foundry.applications.ux.TextEditor.implementation.enrichHTML(
      resolveBiographyPlaceholders(system.biography, system),
      {
        secrets: Boolean(actor.isOwner),
        rollData: typeof actor.getRollData === "function" ? actor.getRollData() : {}
      }
    );
    const isEditable = this.isEditable;
    const skillsDisplay = getActorSkillsDisplay(actor);
    const skillsDisplayMode = ACTOR_SKILLS_DISPLAY_MODES.includes(
      String(system.skillsDisplay ?? "")
    )
      ? String(system.skillsDisplay)
      : "global";
    const labels = {
      points: game.i18n.localize("YAUS.Points.Points"),
      parameterPoints: game.i18n.localize("YAUS.Points.ParameterPoints"),
      skillPoints: game.i18n.localize("YAUS.Points.SkillPoints"),
      experience: game.i18n.localize("YAUS.Points.Experience"),
      pp: game.i18n.localize("YAUS.Points.Short.Parameter"),
      sp: game.i18n.localize("YAUS.Points.Short.Skill"),
      exp: game.i18n.localize("YAUS.Points.Short.Experience"),
      max: game.i18n.localize("YAUS.Common.Max"),
      min: game.i18n.localize("YAUS.Common.Min"),
      modifier: game.i18n.localize("YAUS.Common.Modifier"),
      current: game.i18n.localize("YAUS.Common.Current"),
      none: game.i18n.localize("YAUS.Common.None")
    };
    const parameterPoints = Number(system.creation.parameterPoints);
    const skillPoints = Number(system.creation.skillPoints);
    const experience = Number(system.experience);
    const skillList = Array.from(system.skills ?? []);
    const professionalTotal = professionalCount(skillList);
    const professionalLimit = getProfessionalSkillLimit();
    const effectSources = collectEffectSources({
      skills: skillList,
      features: system.features ?? [],
      equipment: system.equipment ?? []
    });
    const modifierResourceByTarget = {
      healthMax: "health",
      stressMax: "stress",
      defense: "defense",
      initiative: "initiative"
    };
    const modifierFor = target => {
      const entries = effectSources.stats[target] ?? [];
      const sourceTotal = entries.reduce((sum, entry) => sum + Number(entry.value ?? 0), 0);
      const resourceKey = modifierResourceByTarget[target];
      const manualTotal = Number(system.resources?.[resourceKey]?.modifier ?? 0) || 0;
      const total = sourceTotal + manualTotal;
      const lines = [];
      if (manualTotal !== 0) {
        lines.push(
          `${game.i18n.localize("YAUS.Settings.ManualOverride")}: ${signedValue(manualTotal)}`
        );
      }
      for (const entry of entries) {
        const suffix = entry.perLevel
          ? ` (${game.i18n.localize("YAUS.Effects.PerLevel")})`
          : "";
        lines.push(`${entry.name}: ${signedValue(entry.value)}${suffix}`);
      }
      return {
        total,
        sourceTotal,
        manualTotal,
        text: signedValue(total),
        hasModifiers: entries.length > 0 || manualTotal !== 0,
        tooltip: lines.length
          ? lines.join("\n")
          : game.i18n.localize("YAUS.Effects.NoSources")
      };
    };
    const parameterCurrency = phase === PHASES.CREATION ? labels.pp : labels.exp;
    const skillCurrency = phase === PHASES.CREATION ? labels.sp : labels.exp;
    const fundsFor = type => {
      if (type === "parameter") {
        return phase === PHASES.CREATION ? parameterPoints : experience;
      }
      return phase === PHASES.CREATION ? skillPoints : experience;
    };

    const parameters = definitions.map(definition => {
      const baseValue = readParameterValue(system.parameters, definition);
      const value = Number(system.parameterValues?.[definition.id] ?? baseValue);
      const effectModifier = value - baseValue;
      const min = parameterMinimum(definition);
      const max = parameterMaximum(
        definition,
        phase === PHASES.CREATION ? BASE_PARAMETER_MAX : getParameterLimit()
      );
      const nextCost = parameterStepCost(baseValue + 1, { phase, multiplier });
      const refund = baseValue > 0
        ? parameterStepRefund(baseValue, { phase, multiplier })
        : 0;
      const funds = fundsFor("parameter");
      const enough = isNpc || funds >= nextCost;
      const canIncrease = isEditable && baseValue < max && (isNpc || enough);
      const canDecrease = isEditable && baseValue > min;
      let increaseHint;
      if (baseValue >= max) increaseHint = game.i18n.localize("YAUS.Hints.atMaximum");
      else if (!enough) {
        increaseHint = game.i18n.format("YAUS.Hints.insufficient", {
          cost: nextCost,
          available: funds,
          currency: parameterCurrency
        });
      } else if (!isNpc) {
        increaseHint = game.i18n.format("YAUS.Hints.nextCost", {
          cost: nextCost,
          currency: parameterCurrency
        });
      } else {
        increaseHint = game.i18n.localize("YAUS.Hints.npcFree");
      }

      return {
        id: definition.id,
        kind: definition.kind,
        isAdditional: definition.kind === "additional",
        label: parameterLabel(definition),
        abbreviation: parameterAbbreviation(definition),
        value,
        baseValue,
        effectModifier,
        min,
        max,
        excludeFromNpc: definition.excludeFromNpc,
        canIncrease,
        canDecrease,
        showControls: isEditable && (isNpc || phase === PHASES.CREATION || funds >= nextCost),
        showDecreaseControl: isEditable && (isNpc || phase === PHASES.CREATION),
        increaseHint,
        decreaseHint: canDecrease
          ? (isNpc
            ? game.i18n.localize("YAUS.Hints.npcFree")
            : game.i18n.format("YAUS.Hints.refund", {
              refund,
              currency: parameterCurrency
            }))
          : game.i18n.localize("YAUS.Hints.atMinimum"),
        costText: isNpc ? "—" : `${nextCost} ${parameterCurrency}`,
        refundText: isNpc ? "—" : `${refund} ${parameterCurrency}`
      };
    });

    const skillEffectTotals = collectSkillEffectTotals({
      skills: system.skills ?? [],
      features: system.features ?? [],
      equipment: system.equipment ?? []
    });
    const skills = skillList.map(skill => {
      const isProfessional = Boolean(skill.professional);
      const limitMax = skillEffectTotals.limits[skill.id];
      const max = Math.min(MAX_SKILL_LEVEL, limitMax ?? MAX_SKILL_LEVEL);
      const effectiveLevel = effectiveSkillLevel(skill, skillEffectTotals);
      const overLimit = skill.level > max;
      const nextCost = skillStepCost(skill.level + 1, {
        phase,
        professional: isProfessional,
        multiplier
      });
      const refund = skill.level > 0
        ? skillStepRefund(skill.level, {
          phase,
          professional: isProfessional,
          multiplier
        })
        : 0;
      const investedCost = skillTotalCost(skill.level, {
        phase,
        professional: isProfessional,
        multiplier
      });
      const funds = fundsFor("skill");
      const professionalBlocked = phase === PHASES.CREATION
        && isProfessional
        && skill.level === 0
        && professionalTotal >= professionalLimit;
      const enough = isNpc || funds >= nextCost;
      const canIncrease = isEditable
        && !overLimit
        && skill.level < max
        && !professionalBlocked
        && (isNpc || enough);
      let increaseHint;
      if (overLimit) increaseHint = game.i18n.format("YAUS.Hints.skillLimitExceeded", { max });
      else if (skill.level >= max) {
        increaseHint = limitMax !== undefined
          ? game.i18n.format("YAUS.Hints.skillAtLimit", { max })
          : game.i18n.localize("YAUS.Hints.atMaximum");
      }
      else if (professionalBlocked) increaseHint = game.i18n.localize("YAUS.Errors.professionalLimit");
      else if (!enough) {
        increaseHint = game.i18n.format("YAUS.Hints.insufficient", {
          cost: nextCost,
          available: funds,
          currency: skillCurrency
        });
      } else {
        increaseHint = isNpc
          ? game.i18n.localize("YAUS.Hints.npcFree")
          : game.i18n.format("YAUS.Hints.nextCost", {
            cost: nextCost,
            currency: skillCurrency
          });
      }

      return {
        ...skill,
        isDefault: Boolean(skill.default),
        canRenameDefault: Boolean(skill.default) && isEditable && game.user.isGM,
        hasEffects: (skill.effects?.length ?? 0) > 0,
        effectSummary: summarizeEffects(skill.effects, definitions, skill.level, skillList),
        effectiveLevel,
        levelModifier: effectiveLevel - skill.level,
        showModifiedLevel: effectiveLevel !== skill.level,
        limitMax: limitMax ?? null,
        overLimit,
        canIncrease,
        canDecrease: isEditable && skill.level > 0,
        increaseHint,
        decreaseHint: skill.level > 0
          ? (isNpc
            ? game.i18n.localize("YAUS.Hints.npcFree")
            : game.i18n.format("YAUS.Hints.refund", { refund, currency: skillCurrency }))
          : game.i18n.localize("YAUS.Hints.atMinimum"),
        costText: isNpc ? "—" : `${nextCost} ${skillCurrency}`,
        investedText: isNpc ? "—" : `${investedCost} ${skillCurrency}`,
        refundText: isNpc ? "—" : `${refund} ${skillCurrency}`,
        professionalLabel: game.i18n.localize("YAUS.Skill.Professional"),
        ordinaryLabel: game.i18n.localize("YAUS.Skill.Ordinary")
      };
    });

    const invalidParameter = parameters.some(parameter => {
      return parameter.baseValue < parameter.min || parameter.baseValue > parameter.max;
    });
    const overLimitSkill = skills.find(skill => skill.overLimit);
    const invalidSkill = skills.some(skill => {
      return skill.level < 0 || skill.level > MAX_SKILL_LEVEL || skill.overLimit;
    });
    const canConfirm = isEditable
      && phase === PHASES.CREATION
      && parameterPoints === 0
      && skillPoints === 0
      && professionalTotal <= professionalLimit
      && !invalidParameter
      && !invalidSkill;
    let confirmHint = "";
    if (parameterPoints !== 0 || skillPoints !== 0) {
      confirmHint = game.i18n.localize("YAUS.Hints.unspentCreationPoints");
    } else if (professionalTotal > professionalLimit) {
      confirmHint = game.i18n.localize("YAUS.Errors.professionalLimit");
    } else if (invalidParameter) {
      confirmHint = game.i18n.localize("YAUS.Hints.parameterOutOfRange");
    } else if (overLimitSkill) {
      confirmHint = game.i18n.format("YAUS.Errors.skillLimitExceeded", {
        max: overLimitSkill.limitMax
      });
    } else if (invalidSkill) {
      confirmHint = game.i18n.localize("YAUS.Errors.creationSkillOutOfRange");
    }

    const offsets = getNpcPoolOffsets();
    const preset = system.npc?.randomPreset ?? "normal";
    const npcPresets = ["weak", "normal", "strong"].map(id => ({
      id,
      label: game.i18n.localize(`YAUS.Npc.${id}`),
      total: npcPoolTotal(definitions, id, offsets),
      selected: preset === id
    }));
    const eligibleNpc = definitions.filter(definition => {
      return definition.kind === "base" || !definition.excludeFromNpc;
    });
    const npcPool = npcPoolTotal(definitions, preset, offsets);
    const npcMin = eligibleNpc.reduce((sum, definition) => sum + parameterMinimum(definition), 0);
    const npcMax = eligibleNpc.reduce((sum, definition) => sum + parameterMaximum(definition, getParameterLimit()), 0);
    const npcRandomDisabled = !isEditable || npcPool < npcMin || npcPool > npcMax;

    const derived = system.derived ?? {
      healthMax: system.resources.health.max,
      stressMax: system.resources.stress.max,
      defense: system.resources.defense.total,
      initiative: system.resources.initiative.total
    };
    const theme = actorAppearance(actor);
    const cardBorder = hexToRgba(theme.borderColor, theme.borderOpacity);
    const panelBorder = theme.panelBorders ? cardBorder : "transparent";
    const stressState = actorStressState(actor);
    const stressWarning = {
      level: stressState.warning.level,
      message: stressWarningMessage(stressState.warning)
    };
    const injuryThreshold = actorInjuryThreshold(actor);
    const fateValue = Number(actor.system.resources.fate.value ?? 0);
    const fateMax = Number(
      actor.system.derived?.fateMax
      ?? actor.system.resources.fate.max
      ?? 0
    );
    const itemIcons = getItemTypeIcons();
    const linkedResourceByItem = new Map(
      (system.customResources ?? [])
        .filter(resource => resource.linkedItemId)
        .map(resource => [resource.linkedItemId, resource])
    );
    const equipmentById = new Map((system.equipment ?? []).map(item => [item.id, item]));
    const items = Array.from(system.equipment ?? []).map(item => ({
      ...item,
      typeIcon: itemTypeIcon(item.type, itemIcons),
      typeLabel: itemTypeLabel(item.type),
      hasEffects: (item.effects?.length ?? 0) > 0,
      effectSummary: summarizeEffects(item.effects, definitions, null, skillList),
      linkedResource: linkedResourceByItem.get(item.id) ?? null,
      linkedResourceName: linkedResourceByItem.get(item.id)?.name ?? "",
      equipTitle: game.i18n.localize(
        item.equipped ? "YAUS.Inventory.Unequip" : "YAUS.Inventory.Equip"
      ),
      attack: weaponAttackData(item, actor)
    }));

    const equippedOrder = normalizeEquippedOrder(
      system.equippedOrder,
      system.attacks,
      system.equipment
    );
    const equippedOrderIndex = new Map(
      equippedOrder.map((token, index) => [token, index])
    );

    const maxEquippedArmor = getMaxEquippedArmor();
    let armorCount = 0;
    const equippedItems = items
      .filter(item => item.equipped)
      .map(item => {
        const isArmor = item.type === "armor";
        const isClothing = item.type === "clothing";
        if (isArmor) armorCount += 1;
        const overLimit = isArmor && armorCount > maxEquippedArmor;
        const armorBonus = (isArmor || isClothing) && Number(item.defense) !== 0
          ? signedValue(item.defense)
          : "";
        return {
          ...item,
          isArmor,
          isClothing,
          isWeapon: item.type === "weapon",
          armorBonus,
          overLimit,
          sortOrder: equippedOrderIndex.get(`item:${item.id}`) ?? 0,
          overLimitHint: overLimit
            ? game.i18n.format("YAUS.Equipped.ArmorLimit", { count: maxEquippedArmor })
            : ""
        };
      });
    const customAttacks = Array.from(system.attacks ?? []).map(attack => ({
      ...attack,
      typeIcon: itemTypeIcon("weapon", itemIcons),
      typeLabel: game.i18n.localize("YAUS.WeaponType.special"),
      sortOrder: equippedOrderIndex.get(`attack:${attack.id}`) ?? 0,
      attack: customAttackData(attack, actor)
    }));
    const fists = fistsAttackData(actor);
    const caseFile = getInterfaceStyle() === "caseFile";
    if (caseFile) {
      for (const row of [...equippedItems, ...customAttacks]) {
        row.caption = attackCaption(actor, row.attack, false, skillEffectTotals);
      }
    }
    const parameterById = new Map(definitions.map(definition => [definition.id, definition]));
    const skillById = new Map(skills.map(skill => [skill.id, skill]));
    const resources = sortedResourceEntries(system.customResources ?? [], actor).map(resource => {
      const linkedItem = resource.linkedItemId ? equipmentById.get(resource.linkedItemId) ?? null : null;
      const maxMode = resourceMaxMode(resource);
      const maxSource = resourceMaxSource(resource);
      let maxSourceLabel = "";
      if (maxMode === "parameter") {
        const definition = parameterById.get(maxSource);
        if (definition) {
          maxSourceLabel = `${parameterLabel(definition)} (${parameterAbbreviation(definition)})`;
        }
      } else if (maxMode === "skill") {
        const skill = skillById.get(maxSource);
        if (skill) maxSourceLabel = `${skill.name} (${skill.level})`;
      }
      return {
        ...resource,
        meter: caseFile ? customMeterStyle(resource.value, resource.effectiveMax) : "",
        linkedItem,
        linkedItemName: linkedItem?.name ?? "",
        maxMode,
        maxSource,
        maxSourceLabel,
        isDynamicMax: maxMode !== "fixed"
      };
    });
    const naturalResources = resources.filter(resource => resource.type === "natural");
    const ordinaryResources = resources.filter(resource => resource.type !== "natural");
    const headerResources = resources.slice(0, 4);
    const tokenWildcardImages = await getWildcardTokenImages(actor);
    const tokenWildcard = isEditable
      && tokenHudWildcardActive()
      && isWildcardTokenSource(actor.prototypeToken?.texture?.src)
      && tokenWildcardImages.length > 1;
    const tokenImg = resolveDisplayTokenImage(actor, tokenWildcardImages);
    const defaultIcon = CONST.DEFAULT_TOKEN;
    const biographyEditing = this._biographyEditing === true;

    return {
      ...context,
      actor,
      system,
      isNpc,
      showFate: actor.type !== "unnamedNpc",
      isCharacter: !isNpc,
      isEditable,
      isGM: game.user.isGM,
      typeLabel: game.i18n.localize(`TYPES.Actor.${actor.type}`),
      phase,
      isCreation: phase === PHASES.CREATION,
      multiplier,
      parameters,
      skills,
      skillsList: skillsDisplay === "list",
      skillsDisplayOptions: [
        {
          id: "global",
          label: game.i18n.localize("YAUS.Settings.SkillsDisplay.Global"),
          selected: skillsDisplayMode === "global"
        },
        {
          id: "default",
          label: game.i18n.localize("YAUS.Settings.SkillsDisplay.Default"),
          selected: skillsDisplayMode === "default"
        },
        {
          id: "list",
          label: game.i18n.localize("YAUS.Settings.SkillsDisplay.List"),
          selected: skillsDisplayMode === "list"
        }
      ],
      skillCount: skills.length,
      professionalTotal,
      professionalLimit,
      features: Array.from(system.features ?? []).map(feature => ({
        ...feature,
        kindLabel: game.i18n.localize(`YAUS.FeatureKind.${feature.kind}`),
        kindIcon: FEATURE_KIND_ICONS[feature.kind] ?? FEATURE_KIND_ICONS.positive,
        hasEffects: (feature.effects?.length ?? 0) > 0,
        effectSummary: summarizeEffects(feature.effects, definitions, null, skillList),
        iconUrl: featureIconUrl(feature.icon),
        showTemporaryIcon: feature.kind === "temporary" && Boolean(feature.icon),
        showRemovedOn: feature.kind === "temporary" && Boolean(feature.removedOn)
      })),
      items,
      hasItems: items.length > 0,
      equippedItems,
      hasEquippedItems: equippedItems.length > 0,
      customAttacks,
      hasCustomAttacks: customAttacks.length > 0,
      maxEquippedArmor,
      fists,
      hasFeatures: (system.features ?? []).length > 0,
      featuresCollapsed: this._featuresCollapsed === true,
      equippedCollapsed: this._equippedCollapsed === true,
      effectModifiers: {
        healthMax: modifierFor("healthMax"),
        stressMax: modifierFor("stressMax"),
        defense: modifierFor("defense"),
        initiative: modifierFor("initiative")
      },
      resources,
      naturalResources,
      ordinaryResources,
      hasResources: resources.length > 0,
      headerResources,
      creation: {
        parameterPoints,
        skillPoints,
        experience,
        canConfirm,
        confirmHint,
        canDecreaseExperience: isEditable && experience > 0
      },
      derived,
      caseFile,
      file: caseFile ? {
        health: meterStyle(system.resources.health.value, derived.healthMax),
        stress: meterStyle(system.resources.stress.value, derived.stressMax),
        stars: fateMarks(fateValue, fateMax),
        fate: meterStyle(fateValue, fateMax),
        fists: attackCaption(actor, fists, false, skillEffectTotals)
      } : null,
      fate: { value: fateValue, max: fateMax, canRefill: fateValue < fateMax },
      injury: {
        label: game.i18n.localize("YAUS.Injury.Label"),
        hint: game.i18n.localize("YAUS.Injury.Hint"),
        check: actorInjuryCheck(actor),
        value: injuryThreshold
      },
      stressWarning,
      npcBoss: Boolean(system.npc?.boss),
      theme,
      themeStyle: `--yaus-font:${theme.fontFamily};--yaus-ink:${theme.textColor};--yaus-surface:${hexToRgba(theme.backgroundColor, theme.backgroundOpacity)};--yaus-name-field-bg:${theme.nameFieldBackground};--yaus-card-border:${cardBorder};--yaus-card-border-width:${theme.borderWidth}px;--yaus-panel-border:${panelBorder};--yaus-panel-border-width:${theme.borderWidth}px;--yaus-inventory-bg:${theme.inventoryBackground};--yaus-inventory-header-bg:${theme.inventoryHeaderBackground};--yaus-inventory-border:${theme.inventoryBorderColor};--yaus-positive:${theme.positiveColor};--yaus-negative:${theme.negativeColor};--yaus-stress:${theme.stressColor};--yaus-feature-icon-color:${theme.featureIconColor};--yaus-feature-icon-opacity:${theme.featureIconOpacity / 100};`,
      maxBorderWidth: MAX_BORDER_WIDTH,
      fonts: fontOptionsContext(theme.font),
      themePresetOptions: colorThemePresetOptions(theme.preset),
      tokenImg,
      tokenWildcard,
      portraitCustom: Boolean(actor.img) && actor.img !== defaultIcon,
      tokenCustom: Boolean(tokenImg) && tokenImg !== defaultIcon,
      biographyEditing,
      biographyHTML,
      npcPresets,
      npcRandomConfirmed: Boolean(system.npc?.randomConfirmed),
      npcPool,
      npcRandomDisabled,
      npcRandomHint: npcRandomDisabled
        ? game.i18n.localize("YAUS.Errors.invalidNpcPool")
        : game.i18n.localize("YAUS.Npc.RandomHint"),
      labels
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    if (options.isFirstRender) actionOverlay.noteActor(this.actor);
    if (context.caseFile && this.isEditable) {
      const actor = this.actor;
      activateVitalMeters(this.element, actor, () => this.isEditable && this.actor === actor);
    }
    for (const input of this.element?.querySelectorAll(
      "input[data-resource-value], input[data-resource-max]"
    ) ?? []) {
      input.addEventListener("change", async event => {
        event.preventDefault();
        event.stopPropagation();
        const resource = (this.actor.system.customResources ?? [])
          .find(entry => entry.id === input.dataset.resourceId);
        if (!resource) return;
        const patch = {};
        if (input.hasAttribute("data-resource-value")) {
          patch.value = Math.max(0, Math.trunc(Number(input.value) || 0));
        } else {
          const raw = String(input.value ?? "").trim();
          patch.max = raw === "" ? null : Math.max(0, Math.trunc(Number(raw) || 0));
        }
        try {
          await updateResource(this.actor, resource.id, patch);
        } catch (error) {
          notifyError(error);
        }
      });
    }
    const fateValueInput = this.element?.querySelector("[data-fate-value]");
    fateValueInput?.addEventListener("change", async event => {
      event.preventDefault();
      event.stopPropagation();
      try {
        await this.actor.update({
          "system.resources.fate.value": Math.max(
            0,
            Math.trunc(Number(fateValueInput.value) || 0)
          )
        });
      } catch (error) {
        notifyError(error);
      }
    });
    const biographyInput = this.element?.querySelector("[data-biography-input]");
    biographyInput?.addEventListener("change", event => event.stopPropagation());
    biographyInput?.addEventListener("input", event => event.stopPropagation());
    const themePreset = this.element?.querySelector("[data-theme-preset]");
    if (themePreset) {
      themePreset.addEventListener("change", () => {
        const preset = COLOR_THEME_PRESETS[themePreset.value];
        if (preset) this._applyThemePreset(preset);
      });
      for (const field of this.element.querySelectorAll("[data-theme-field]")) {
        field.addEventListener("change", () => {
          if (themePreset.value !== "custom") themePreset.value = "custom";
        });
      }
    }
    for (const row of this.element?.querySelectorAll(".inventory-row[data-item-id]") ?? []) {
      row.addEventListener("dragstart", event => {
        if (!this.isEditable || !event.dataTransfer) return;
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", JSON.stringify({
          type: "YausInventoryItem",
          actorUuid: this.actor.uuid,
          itemId: row.dataset.itemId
        }));
      });
    }
    for (const handle of this.element?.querySelectorAll("[data-sort-drag]") ?? []) {
      handle.addEventListener("click", event => {
        event.stopPropagation();
      });
      handle.addEventListener("dragstart", event => {
        if (!this.isEditable || !event.dataTransfer) {
          event.preventDefault();
          return;
        }
        event.stopPropagation();
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", JSON.stringify({
          type: "YausSort",
          actorUuid: this.actor.uuid,
          sortType: handle.dataset.sortDrag,
          id: handle.dataset.sortId
        }));
      });
    }
    for (const row of this.element?.querySelectorAll(".feature-row") ?? []) {
      row.addEventListener("keydown", event => {
        if (event.target !== row) return;
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        row.click();
      });
    }
  }

  _toggleDisabled(disabled) {
    super._toggleDisabled(disabled);
    if (!disabled) return;
    for (const button of this.form?.querySelectorAll(".sheet-tabs [data-action='tab']") ?? []) {
      if (OBSERVER_TABS.has(button.dataset.tab)) button.disabled = false;
    }
  }

  _processFormData(event, form, formData) {
    for (const input of form.querySelectorAll('input[type="number"][name]')) {
      if (input.disabled || input.readOnly) continue;
      const raw = String(input.value ?? "").trim();
      const numeric = Number(raw);
      const value = raw === "" || raw === "-" || !Number.isFinite(numeric)
        ? 0
        : Math.trunc(numeric);
      input.value = String(value);
      formData.object[input.name] = value;
    }
    return super._processFormData(event, form, formData);
  }

  async _onDrop(event) {
    const inventoryData = readInventoryDragData(event);
    if (inventoryData) {
      if (inventoryData.actorUuid === this.actor.uuid) {
        const targetRow = event.target?.closest?.(".inventory-row[data-item-id]");
        const targetId = targetRow?.dataset.itemId;
        if (targetId && targetId !== inventoryData.itemId) {
          try {
            await reorderInventoryItem(this.actor, inventoryData.itemId, targetId);
          } catch (error) {
            notifyError(error);
          }
        }
        return true;
      }
      return handleInventoryTransferData(inventoryData, this.actor);
    }

    let sortData = null;
    try {
      sortData = JSON.parse(event.dataTransfer?.getData("text/plain") ?? "null");
    } catch {
      sortData = null;
    }
    if (sortData?.type === "YausSort" && sortData.actorUuid === this.actor.uuid) {
      if (["attack", "item"].includes(sortData.sortType)) {
        const target = event.target?.closest?.("[data-sort-key]");
        const sourceKey = `${sortData.sortType}:${sortData.id}`;
        const targetKey = target?.dataset?.sortKey ?? "";
        if (targetKey && targetKey !== sourceKey) {
          try {
            await reorderEquippedRow(this.actor, sourceKey, targetKey);
          } catch (error) {
            notifyError(error);
          }
        }
        return true;
      }

      if (sortData.sortType === "resource") {
        const targetRow = event.target?.closest?.("[data-resource-row-id]");
        const targetId = targetRow?.dataset?.resourceRowId ?? "";
        if (targetId && targetId !== sortData.id) {
          try {
            await reorderResource(this.actor, sortData.id, targetId);
          } catch (error) {
            notifyError(error);
          }
        }
        return true;
      }

      const targetSpec = {
        skill: {
          selector: ".skill-row[data-skill-id]",
          field: "skillId",
          reorder: reorderSkill
        },
        feature: {
          selector: ".feature-row[data-feature-id]",
          field: "featureId",
          reorder: reorderFeature
        }
      }[sortData.sortType];
      const target = targetSpec
        ? event.target?.closest?.(targetSpec.selector)
        : null;
      const targetId = target?.dataset?.[targetSpec?.field ?? ""];
      if (targetSpec && targetId && targetId !== sortData.id) {
        try {
          await targetSpec.reorder(this.actor, sortData.id, targetId);
        } catch (error) {
          notifyError(error);
        }
      }
      return true;
    }

    return super._onDrop(event);
  }

  async _onDropItem(event, item) {
    if (!this.actor.isOwner) return null;
    try {
      const system = item.system.toObject?.() ?? { ...item.system };
      await addItem(this.actor, {
        ...system,
        name: item.name,
        img: item.img,
        type: item.type
      });
      return item;
    } catch (error) {
      notifyError(error);
      return null;
    }
  }

  static async _onIncreaseParameter(event, target) {
    try {
      await increaseParameter(this.actor, target.dataset.parameterId);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onDecreaseParameter(event, target) {
    try {
      await decreaseParameter(this.actor, target.dataset.parameterId);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onRollParameter(event, target) {
    try {
      const parameterId = target.dataset.parameterId;
      new YausRollDialog({ actor: this.actor, parameterId }).render({ force: true });
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onRollSkill(event, target) {
    try {
      const skillId = target.dataset.skillId;
      new YausRollDialog({ actor: this.actor, skillId }).render({ force: true });
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onAddSkill() {
    try {
      const data = await openSkillDialog(null, {
        skills: this.actor.system.skills ?? []
      });
      if (!data) return;
      await addSkill(this.actor, data);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onEditSkill(event, target) {
    try {
      const skill = this.actor.system.skills.find(entry => entry.id === target.dataset.skillId);
      if (!skill || skill.default) return;
      const data = await openSkillDialog(skill, {
        skills: this.actor.system.skills ?? []
      });
      if (!data) return;
      await updateSkill(this.actor, skill.id, data);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onRenameDefaultSkill(event, target) {
    try {
      if (!this.isEditable || !game.user.isGM) return;
      const skill = this.actor.system.skills.find(entry => entry.id === target.dataset.skillId);
      if (!skill || !skill.default) return;
      const data = await openSkillRenameDialog(skill);
      if (!data) return;
      await renameDefaultSkill(this.actor, skill.id, data.name);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onShowSkillDescription(event, target) {
    try {
      const skill = this.actor.system.skills.find(entry => entry.id === target.dataset.skillId);
      if (!skill) return;
      const description = String(skill.description ?? "").trim();
      const content = description
        ? `<p class="skill-description-dialog">${foundry.utils.escapeHTML(description).replaceAll("\n", "<br>")}</p>`
        : `<p class="skill-description-dialog">${foundry.utils.escapeHTML(game.i18n.localize("YAUS.Skill.NoDescription"))}</p>`;
      await foundry.applications.api.DialogV2.prompt({
        classes: ["dialog", "yaus-confirm"],
        window: { title: skill.name },
        content,
        ok: { label: game.i18n.localize("YAUS.Common.Close") }
      });
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onDeleteSkill(event, target) {
    try {
      const skill = this.actor.system.skills.find(entry => entry.id === target.dataset.skillId);
      if (!skill || skill.default) return;
      const confirmed = await confirmDelete(
        game.i18n.localize("YAUS.Skill.DeleteTitle"),
        game.i18n.format("YAUS.Skill.DeleteMessage", { name: skill.name })
      );
      if (!confirmed) return;
      await deleteSkill(this.actor, skill.id);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onIncreaseSkill(event, target) {
    try {
      await increaseSkill(this.actor, target.dataset.skillId);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onDecreaseSkill(event, target) {
    try {
      await decreaseSkill(this.actor, target.dataset.skillId);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onAddFeature() {
    try {
      const data = await openFeatureDialog(null, {
        skills: this.actor.system.skills ?? []
      });
      if (!data) return;
      await addFeature(this.actor, data);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onEditFeature(event, target) {
    try {
      const feature = this.actor.system.features.find(entry => entry.id === target.dataset.featureId);
      if (!feature) return;
      const data = await openFeatureDialog(feature, {
        skills: this.actor.system.skills ?? []
      });
      if (!data) return;
      await updateFeature(this.actor, feature.id, data);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onDeleteFeature(event, target) {
    try {
      const feature = this.actor.system.features.find(entry => entry.id === target.dataset.featureId);
      if (!feature) return;
      const confirmed = await confirmDelete(
        game.i18n.localize("YAUS.Feature.DeleteTitle"),
        game.i18n.format("YAUS.Feature.DeleteMessage", { name: feature.name })
      );
      if (!confirmed) return;
      await deleteFeature(this.actor, feature.id);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onShowFeatureDescription(event, target) {
    try {
      const feature = (this.actor.system.features ?? [])
        .find(entry => entry.id === target.dataset.featureId);
      if (!feature) return;
      const description = String(feature.description ?? "").trim();
      const content = description
        ? `<p class="feature-description-dialog">${foundry.utils.escapeHTML(description).replaceAll("\n", "<br>")}</p>`
        : `<p class="feature-description-dialog">${foundry.utils.escapeHTML(game.i18n.localize("YAUS.Feature.NoDescription"))}</p>`;
      await foundry.applications.api.DialogV2.prompt({
        classes: ["dialog", "yaus-confirm"],
        window: { title: feature.name },
        content,
        ok: { label: game.i18n.localize("YAUS.Common.Close") }
      });
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onToggleFeaturesCollapsed() {
    this._featuresCollapsed = this._featuresCollapsed !== true;
    await this.render();
  }

  static async _onToggleEquippedCollapsed() {
    this._equippedCollapsed = this._equippedCollapsed !== true;
    await this.render();
  }

  static async _onAddResource() {
    try {
      const data = await openResourceDialog(null, {
        parameters: getParameterDefinitions(),
        skills: this.actor.system.skills ?? []
      });
      if (!data) return;
      await addResource(this.actor, data);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onEditResource(event, target) {
    try {
      const resource = (this.actor.system.customResources ?? [])
        .find(entry => entry.id === target.dataset.resourceId);
      if (!resource) return;
      const data = await openResourceDialog(resource, {
        parameters: getParameterDefinitions(),
        skills: this.actor.system.skills ?? []
      });
      if (!data) return;
      await updateResource(this.actor, resource.id, data);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onDeleteResource(event, target) {
    try {
      const resource = (this.actor.system.customResources ?? [])
        .find(entry => entry.id === target.dataset.resourceId);
      if (!resource) return;
      const confirmed = await confirmDelete(
        game.i18n.localize("YAUS.Resource.DeleteTitle"),
        game.i18n.format("YAUS.Resource.DeleteMessage", { name: resource.name })
      );
      if (!confirmed) return;
      await deleteResource(this.actor, resource.id);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onAddItem() {
    try {
      const data = await openItemDialog(null, {
        skills: this.actor.system.skills ?? [],
        resources: this.actor.system.customResources ?? [],
        actor: this.actor
      });
      if (!data) return;
      await addItem(this.actor, data);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onSortInventory() {
    try {
      await sortInventory(this.actor);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onEditItem(event, target) {
    try {
      const item = this.actor.system.equipment.find(entry => entry.id === target.dataset.itemId);
      if (!item) return;
      const data = await openItemDialog(item, {
        skills: this.actor.system.skills ?? [],
        resources: this.actor.system.customResources ?? [],
        actor: this.actor
      });
      if (!data) return;
      await updateItem(this.actor, item.id, data);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onDeleteItem(event, target) {
    try {
      const item = this.actor.system.equipment.find(entry => entry.id === target.dataset.itemId);
      if (!item) return;
      const confirmed = await confirmDelete(
        game.i18n.localize("YAUS.Item.DeleteTitle"),
        game.i18n.format("YAUS.Item.DeleteMessage", { name: item.name })
      );
      if (!confirmed) return;
      await deleteItem(this.actor, item.id);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onViewItem(event, target) {
    try {
      await openItemViewer(this.actor, target.dataset.itemId);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onAddAttack() {
    try {
      const data = await openAttackDialog(null, {
        skills: this.actor.system.skills ?? [],
        resources: this.actor.system.customResources ?? [],
        actor: this.actor
      });
      if (!data) return;
      await addAttack(this.actor, data);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onEditAttack(event, target) {
    try {
      const attack = (this.actor.system.attacks ?? [])
        .find(entry => entry.id === target.dataset.attackId);
      if (!attack) return;
      const data = await openAttackDialog(attack, {
        skills: this.actor.system.skills ?? [],
        resources: this.actor.system.customResources ?? [],
        actor: this.actor
      });
      if (!data) return;
      await updateAttack(this.actor, attack.id, data);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onDeleteAttack(event, target) {
    try {
      const attack = (this.actor.system.attacks ?? [])
        .find(entry => entry.id === target.dataset.attackId);
      if (!attack) return;
      const confirmed = await confirmDelete(
        game.i18n.localize("YAUS.AttackDialog.DeleteTitle"),
        game.i18n.format("YAUS.AttackDialog.DeleteMessage", { name: attack.name })
      );
      if (!confirmed) return;
      await deleteAttack(this.actor, attack.id);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onToggleItemEquipped(event, target) {
    try {
      await toggleItemEquipped(this.actor, target.dataset.itemId);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onRollWeapon(event, target) {
    try {
      const item = this.actor.system.equipment.find(entry => entry.id === target.dataset.itemId);
      if (!item) return;
      const attack = weaponAttackData(item, this.actor);
      if (!attack) return;
      new YausRollDialog({
        actor: this.actor,
        parameterId: attack.parameterId,
        skillId: attack.skillId,
        modifier: attack.modifier,
        damageFormula: attack.damage,
        resourceId: attack.resourceId,
        resourceCost: attack.resourceCost,
        useResource: Boolean(attack.resourceId && attack.resourceCost > 0),
        range: attack.range,
        melee: attack.melee,
        attack: true,
        attackName: item.name,
        crit: attack.crit
      }).render({ force: true });
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onRollCustomAttack(event, target) {
    try {
      const attack = (this.actor.system.attacks ?? [])
        .find(entry => entry.id === target.dataset.attackId);
      if (!attack) return;
      const data = customAttackData(attack, this.actor);
      if (!data) return;
      new YausRollDialog({
        actor: this.actor,
        parameterId: data.parameterId,
        skillId: data.skillId,
        modifier: data.modifier,
        damageFormula: data.damage,
        resourceId: data.resourceId,
        resourceCost: data.resourceCost,
        useResource: Boolean(data.resourceId && data.resourceCost > 0),
        range: data.range,
        melee: data.melee,
        attack: true,
        attackName: attack.name,
        crit: data.crit
      }).render({ force: true });
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onEditBiography() {
    this._biographyEditing = true;
    await this.render();
  }

  static async _onConfirmBiography() {
    try {
      const textarea = this.element?.querySelector("[data-biography-input]");
      this._biographyEditing = false;
      if (textarea && this.isEditable) {
        await this.actor.update({ "system.biography": textarea.value });
      }
      await this.render();
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onRollFists() {
    try {
      const attack = fistsAttackData(this.actor);
      if (!attack) return;
      new YausRollDialog({
        actor: this.actor,
        parameterId: attack.parameterId,
        skillId: attack.skillId,
        modifier: 0,
        damageMode: "fists",
        parameterIds: ["agi", "str"],
        melee: true,
        attack: true,
        attackName: game.i18n.localize("YAUS.Equipped.Fists")
      }).render({ force: true });
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onConfirmCreation() {
    try {
      const confirmed = await foundry.applications.api.DialogV2.confirm({
        classes: ["dialog", "yaus-confirm"],
        window: { title: game.i18n.localize("YAUS.Creation.ConfirmTitle") },
        content: `<p>${foundry.utils.escapeHTML(game.i18n.localize("YAUS.Creation.ConfirmMessage"))}</p>`
      });
      if (!confirmed) return;
      await confirmCreation(this.actor);
      ui.notifications.info(game.i18n.localize("YAUS.Notifications.creationConfirmed"));
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onRandomizeNpc(event, target) {
    try {
      const select = this.form?.elements.namedItem("system.npc.randomPreset");
      const preset = select?.value || this.actor.system.npc.randomPreset || "normal";
      const boss = Boolean(this.form?.elements.namedItem("system.npc.boss")?.checked);
      const generated = randomizeNpcParameters({
        definitions: getParameterDefinitions(),
        preset,
        offsets: getNpcPoolOffsets(),
        limit: getParameterLimit(),
        boss
      });
      await applyNpcRandomization(this.actor, preset, generated.values, { boss });
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onConfirmNpcRandom() {
    try {
      if (!this.isEditable) return;
      await this.actor.update({ "system.npc.randomConfirmed": true });
    } catch (error) {
      notifyError(error);
    }
  }

  _applyThemePreset(preset) {
    const set = (name, value) => {
      const field = this.element.querySelector(`[data-theme-field='${name}']`);
      if (field) field.value = value;
    };
    const charsheet = preset.charsheet;
    set("font", charsheet.font);
    set("textColor", charsheet.textColor);
    set("backgroundColor", charsheet.backgroundColor);
    set("backgroundOpacity", charsheet.backgroundOpacity);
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
    const panelBorders = this.element.querySelector("[data-theme-field='panelBorders']");
    if (panelBorders) panelBorders.checked = Boolean(charsheet.panelBorders);
  }

  static async _onApplyTheme() {
    try {
      const preset = this.element.querySelector("[data-theme-preset]")?.value;
      const font = this.element.querySelector("[data-theme-field='font']")?.value;
      const textColor = this.element.querySelector("[data-theme-field='textColor']")?.value;
      const backgroundColor = this.element.querySelector("[data-theme-field='backgroundColor']")?.value;
      const backgroundOpacity = this.element.querySelector("[data-theme-field='backgroundOpacity']")?.value;
      const nameFieldBackground = this.element.querySelector("[data-theme-field='nameFieldBackground']")?.value;
      const borderColor = this.element.querySelector("[data-theme-field='borderColor']")?.value;
      const borderWidth = this.element.querySelector("[data-theme-field='borderWidth']")?.value;
      const borderOpacity = this.element.querySelector("[data-theme-field='borderOpacity']")?.value;
      const panelBorders = this.element.querySelector("[data-theme-field='panelBorders']")?.checked;
      const inventoryBackground = this.element.querySelector("[data-theme-field='inventoryBackground']")?.value;
      const inventoryHeaderBackground = this.element.querySelector("[data-theme-field='inventoryHeaderBackground']")?.value;
      const inventoryBorderColor = this.element.querySelector("[data-theme-field='inventoryBorderColor']")?.value;
      const positiveColor = this.element.querySelector("[data-theme-field='positiveColor']")?.value;
      const negativeColor = this.element.querySelector("[data-theme-field='negativeColor']")?.value;
      const stressColor = this.element.querySelector("[data-theme-field='stressColor']")?.value;
      const featureIconColor = this.element.querySelector("[data-theme-field='featureIconColor']")?.value;
      const featureIconOpacity = this.element.querySelector("[data-theme-field='featureIconOpacity']")?.value;
      await this.actor.update({
        [actorThemePath()]: themeFromForm({
          preset,
          font,
          textColor,
          backgroundColor,
          backgroundOpacity,
          nameFieldBackground,
          borderColor,
          borderWidth,
          borderOpacity,
          panelBorders,
          inventoryBackground,
          inventoryHeaderBackground,
          inventoryBorderColor,
          positiveColor,
          negativeColor,
          stressColor,
          featureIconColor,
          featureIconOpacity
        })
      });
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onResetTheme() {
    try {
      await this.actor.update({
        [`${actorThemePath()}.customized`]: false
      });
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onEditPortrait() {
    if (!this.isEditable) return;
    try {
      const picker = new FilePicker.implementation({
        type: "image",
        current: this.actor.img,
        callback: path => this.actor.update({ img: path })
      });
      await picker.browse();
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onEditToken() {
    if (!this.isEditable) return;
    try {
      const current = this.actor.prototypeToken?.texture?.src;
      const picker = new FilePicker.implementation({
        type: "image",
        current,
        callback: path => this.actor.update({ prototypeToken: { texture: { src: path } } })
      });
      await picker.browse();
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onCycleTokenImage(event, target) {
    try {
      if (!this.actor.isOwner && !game.user.isGM) return;
      const direction = Number(target.dataset.direction) < 0 ? -1 : 1;
      await cycleWildcardTokenImage(this.actor, direction);
    } catch (error) {
      notifyError(error);
    }
  }

  static _onConfigureSheet(event) {
    event.stopPropagation();
    if (event.detail > 1) return;
    const configWidth = foundry.applications.apps.DocumentSheetConfig.DEFAULT_OPTIONS.position.width;
    const width = this.position.width === "auto" ? this.element.offsetWidth : this.position.width;
    this.renderChild(new YausActorSheetConfig({
      document: this.document,
      position: {
        top: this.position.top + 40,
        left: this.position.left + ((width - configWidth) / 2)
      }
    }));
  }

  static async _onConfigurePrototypeToken() {
    try {
      if (!this.isEditable || this.actor.isToken) return;
      new CONFIG.Token.prototypeSheetClass({
        prototype: this.actor.prototypeToken,
        position: {
          left: Math.max((this.position?.left ?? 0) - 560 - 10, 10),
          top: this.position?.top ?? 0
        }
      }).render({ force: true });
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onIncreaseExperience() {
    try {
      if (!this.isEditable) return;
      await this.actor.update({
        "system.experience": Number(this.actor.system.experience) + 1
      });
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onDecreaseExperience() {
    try {
      if (!this.isEditable) return;
      const value = Number(this.actor.system.experience);
      if (value <= 0) return;
      await this.actor.update({ "system.experience": value - 1 });
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onOpenFateSpending() {
    try {
      if (!this.actor.isOwner && !game.user.isGM) return;
      new YausFateSpendingDialog({ actor: this.actor }).render({ force: true });
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onRefillFate() {
    try {
      if (!this.isEditable) return;
      await refillFate(this.actor, 1);
    } catch (error) {
      notifyError(error);
    }
  }

  static async _onOpenGmEditor() {
    if (!game.user.isGM) return;
    new YausGmEditor({ actor: this.actor }).render({ force: true });
  }

  static async _onOpenSettings() {
    if (!game.user.isGM) return;
    new YausSettingsApp().render({ force: true });
  }
}
