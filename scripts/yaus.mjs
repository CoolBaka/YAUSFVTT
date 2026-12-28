import {
  ACTOR_TYPES,
  SYSTEM_ID,
  SYSTEM_TITLE,
  actorTokensAreLinked,
  isNpcActorType,
  isYausActorType
} from "./config.mjs";
import {
  CharacterDataModel,
  NpcDataModel
} from "./data/actors.mjs";
import { ItemDataModel } from "./data/items.mjs";
import {
  SETTINGS_MENU_ID,
  SETTING_KEYS,
  getBarBrawlDefaults,
  registerSettings,
  getDefaultSkills,
  getDefaultTheme,
  getParameterDefinitions,
  getStartingParameterPoints,
  getStartingSkillPoints,
  migratedFistsDamageFormula,
  migratedHighStressIcon
} from "./settings.mjs";
import {
  baseParameterCount,
  materializeParameterValues,
  parameterMinimum
} from "./rules/parameters.mjs";
import { computeDerived } from "./rules/derived.mjs";
import { collectEffectTotals } from "./rules/effects.mjs";
import {
  actorSkillsFromDefaults,
  applyAcrobaticsDodgeDefault
} from "./rules/default-skills.mjs";
import { applyGlobalAppearance } from "./helpers/theme.mjs";
import { COLOR_THEME_PRESETS } from "./helpers/color-presets.mjs";
import { resourceMaxValue } from "./helpers/resources.mjs";
import { YausActorSheet } from "./sheets/actor-sheet.mjs";
import { YausItemSheet } from "./sheets/item-sheet.mjs";
import { YausSettingsApp } from "./apps/settings-app.mjs";
import { YausBarBrawlSettingsApp } from "./apps/bar-brawl-settings.mjs";
import { normalizePreset } from "./helpers/bar-brawl.mjs";
import { appendCustomResourceAttributes } from "./helpers/bar-brawl-attributes.mjs";
import { YausCombat } from "./documents/combat.mjs";
import { battlefieldOverlay, handleTokenBarsQuery, TOKEN_BARS_QUERY } from "./apps/battlefield-overlay.mjs";
import { actionOverlay } from "./apps/action-overlay.mjs";
import { YausRollDialog } from "./apps/roll-dialog.mjs";
import { canSeeBattlefieldToken } from "./helpers/targets.mjs";
import { forgetBattlefieldTokens, handleBattlefieldMoveQuery } from "./services/battlefield.mjs";
import {
  handleInventoryTransferData,
  readInventoryDragData
} from "./services/item-transfer.mjs";
import { registerChatActions } from "./services/chat-actions.mjs";
import { DICE_WAIT_QUERY, handleDiceWaitQuery } from "./services/dice-so-nice.mjs";
import { synchronizeLinkedResourceQuantities } from "./services/linked-resources.mjs";
import { baseNpcAttackData } from "./services/npc-attacks.mjs";
import {
  syncActorTokenIcons,
  syncAllActorTokenIcons
} from "./services/token-icons.mjs";
import {
  handleAwaitTimeReplenishmentQuery,
  handleRevertTimeReplenishmentQuery,
  handleTimeReplenishmentSequenceQuery,
  initializePhaseClockIntegration
} from "./services/phase-clock.mjs";
import { inheritedTokenName } from "./services/token-names.mjs";

const actorDirectoryDropTargets = new WeakSet();
const BAR_BRAWL_MENU_ID = "barBrawlIntegration";

function tokenAtCanvasPosition(tokens, x, y) {
  if (!tokens?.quadtree || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const collisionTest = ({ t: token }) => token.visible
    && token.renderable
    && token.interactive
    && token.hitArea?.contains(x - token.x, y - token.y);
  return Array.from(tokens.quadtree.getObjects(
    new PIXI.Rectangle(x, y, 0, 0),
    { collisionTest }
  ))
    .sort((a, b) => a._lastSortedIndex - b._lastSortedIndex)
    .at(0) ?? null;
}

function installActorDirectoryDropTarget(app, element) {
  if (!element || actorDirectoryDropTargets.has(element)) return;
  actorDirectoryDropTargets.add(element);
  element.addEventListener("drop", event => {
    const data = readInventoryDragData(event);
    if (!data) return;
    const entry = event.target?.closest?.(".directory-item[data-entry-id]");
    if (!entry || !element.contains(entry)) return;
    const actor = app?.collection?.get(entry.dataset.entryId);
    if (!actor) return;
    event.preventDefault();
    event.stopPropagation();
    void handleInventoryTransferData(data, actor);
  }, true);
}

/**
 * Add actor-specific custom resources to the native token resource tab before
 * Bar Brawl renders its replacement UI.
 */
function patchTokenResourceAttributes() {
  let proto = CONFIG.Token.prototypeSheetClass?.prototype;
  while (proto && !Object.prototype.hasOwnProperty.call(proto, "_prepareResourcesTab")) {
    proto = Object.getPrototypeOf(proto);
  }
  if (!proto || proto.__yausResourceAttributesPatched) return;
  const original = proto._prepareResourcesTab;
  if (typeof original !== "function") return;
  proto._prepareResourcesTab = async function (...args) {
    const context = await original.apply(this, args);
    const actor = this.actor ?? this.token?.actor;
    if (actor && isYausActorType(actor.type)) {
      appendCustomResourceAttributes(context, actor);
    }
    return context;
  };
  proto.__yausResourceAttributesPatched = true;
}

/** Link actor data for every YAUS prototype token in the world. */
async function ensureLinkedPrototypeTokens() {
  if (!game.user.isGM) return;
  const updates = game.actors
    .filter(actor => actorTokensAreLinked(actor.type))
    .filter(actor => actor.prototypeToken?.actorLink !== true)
    .map(actor => ({ _id: actor.id, "prototypeToken.actorLink": true }));
  if (!updates.length) return;
  try {
    await Actor.updateDocuments(updates);
  } catch (error) {
    console.error("YAUS | Failed to link prototype token actor data", error);
  }
}

function isLegacyEnduranceEffect(effects) {
  if (!Array.isArray(effects) || effects.length !== 1) return false;
  const effect = effects[0];
  return effect?.target === "stat.healthMax"
    && Number(effect.value) === 1
    && effect.perLevel !== true;
}

/** Upgrade the built-in Endurance effect to per-level once per world. */
async function migrateEndurancePerLevel() {
  if (!game.user.isGM) return;
  if (game.settings.get(SYSTEM_ID, SETTING_KEYS.DEFAULT_SKILLS_PER_LEVEL_MIGRATED)) return;

  const defaults = getDefaultSkills();
  let defaultsChanged = false;
  const nextDefaults = defaults.map(skill => {
    if (skill.id !== "default-endurance" || !isLegacyEnduranceEffect(skill.effects)) {
      return skill;
    }
    defaultsChanged = true;
    return {
      ...skill,
      effects: [{ ...skill.effects[0], perLevel: true }]
    };
  });
  if (defaultsChanged) {
    await game.settings.set(SYSTEM_ID, SETTING_KEYS.DEFAULT_SKILLS, nextDefaults);
  }

  const updates = [];
  for (const actor of game.actors) {
    if (!isYausActorType(actor.type)) continue;
    const skills = actor.system.toObject().skills ?? [];
    let changed = false;
    const next = skills.map(skill => {
      if (skill.id !== "default-endurance"
        || !skill.default
        || !isLegacyEnduranceEffect(skill.effects)) {
        return skill;
      }
      changed = true;
      return {
        ...skill,
        effects: [{ ...skill.effects[0], perLevel: true }]
      };
    });
    if (changed) updates.push({ _id: actor.id, "system.skills": next });
  }
  if (updates.length) await Actor.updateDocuments(updates);
  await game.settings.set(SYSTEM_ID, SETTING_KEYS.DEFAULT_SKILLS_PER_LEVEL_MIGRATED, true);
}

/** Make Acrobatics the Dodge default for worlds saved before this pairing. */
async function migrateAcrobaticsDodge() {
  if (!game.user.isGM) return;
  if (game.settings.get(SYSTEM_ID, SETTING_KEYS.ACROBATICS_DODGE_MIGRATED)) return;

  const defaults = getDefaultSkills();
  const nextDefaults = applyAcrobaticsDodgeDefault(defaults);
  if (nextDefaults !== defaults) {
    await game.settings.set(SYSTEM_ID, SETTING_KEYS.DEFAULT_SKILLS, nextDefaults);
  }
  await game.settings.set(SYSTEM_ID, SETTING_KEYS.ACROBATICS_DODGE_MIGRATED, true);
}

/** Upgrade the saved old-default fists formula once per world. */
async function migrateFistsDamageFormula() {
  if (!game.user.isGM) return;
  if (game.settings.get(SYSTEM_ID, SETTING_KEYS.FISTS_DAMAGE_DEFAULT_MIGRATED)) return;

  const current = game.settings.get(SYSTEM_ID, SETTING_KEYS.FISTS_DAMAGE_FORMULA);
  const replacement = migratedFistsDamageFormula(current);
  if (replacement) {
    await game.settings.set(SYSTEM_ID, SETTING_KEYS.FISTS_DAMAGE_FORMULA, replacement);
  }
  await game.settings.set(SYSTEM_ID, SETTING_KEYS.FISTS_DAMAGE_DEFAULT_MIGRATED, true);
}

/** Upgrade the saved old-default high-stress icon once per world. */
async function migrateHighStressIcon() {
  if (!game.user.isGM) return;
  if (game.settings.get(SYSTEM_ID, SETTING_KEYS.HIGH_STRESS_ICON_DEFAULT_MIGRATED)) return;

  const current = game.settings.get(SYSTEM_ID, SETTING_KEYS.HIGH_STRESS_ICON);
  const replacement = migratedHighStressIcon(current);
  if (replacement) {
    await game.settings.set(SYSTEM_ID, SETTING_KEYS.HIGH_STRESS_ICON, replacement);
  }
  await game.settings.set(SYSTEM_ID, SETTING_KEYS.HIGH_STRESS_ICON_DEFAULT_MIGRATED, true);
}

Hooks.on("renderActorDirectory", (app, element) => {
  installActorDirectoryDropTarget(app, element);
});

Hooks.on("phaseClockReady", () => {
  initializePhaseClockIntegration();
});

Hooks.on("dropCanvasData", (canvasBoard, data) => {
  if (data?.type !== "YausInventoryItem") return;
  const token = tokenAtCanvasPosition(
    canvasBoard?.tokens,
    Number(data.x),
    Number(data.y)
  );
  if (!token?.actor) return;
  void handleInventoryTransferData(data, token.actor);
  return false;
});

Hooks.once("init", () => {
  console.log(`${SYSTEM_TITLE} | Initializing YAUS ${game.system.version}`);

  CONFIG.Actor.dataModels.character = CharacterDataModel;
  CONFIG.Actor.dataModels.npc = NpcDataModel;
  CONFIG.Actor.dataModels.unnamedNpc = NpcDataModel;
  CONFIG.Actor.typeLabels ??= {};
  CONFIG.Actor.typeLabels.unnamedNpc = "TYPES.Actor.unnamedNpc";
  for (const type of ["weapon", "armor", "clothing", "misc"]) {
    CONFIG.Item.dataModels[type] = ItemDataModel;
  }
  CONFIG.Item.defaultType = "misc";
  CONFIG.Combat.documentClass = YausCombat;
  CONFIG.Combat.initiative.formula = "@resources.initiative.total";
  CONFIG.Combat.initiative.decimals = 0;
  battlefieldOverlay.installCanvasDropHandler();
  registerChatActions();
  CONFIG.queries ??= {};
  CONFIG.queries[DICE_WAIT_QUERY] = handleDiceWaitQuery;
  CONFIG.queries[TOKEN_BARS_QUERY] = handleTokenBarsQuery;
  CONFIG.queries["yaus.battlefieldMove"] = handleBattlefieldMoveQuery;
  CONFIG.queries["yaus.revertTimeReplenishment"] = handleRevertTimeReplenishmentQuery;
  CONFIG.queries["yaus.awaitTimeReplenishment"] = handleAwaitTimeReplenishmentQuery;
  CONFIG.queries["yaus.timeReplenishmentSequence"] = handleTimeReplenishmentSequenceQuery;

  Hooks.on("preCreateToken", (token, data) => {
    if (!isYausActorType(token.actor?.type)) return;
    if (foundry.utils.getProperty(data, "actorLink") === undefined) {
      token.updateSource({ actorLink: actorTokensAreLinked(token.actor.type) });
    }
  });

  Hooks.on("preUpdateActor", (actor, changes) => {
    if (!isYausActorType(actor?.type)) return;
    synchronizeLinkedResourceQuantities(actor, changes);
  });

  Hooks.on("modifyTokenAttribute", ({ attribute, value, isDelta, isBar }, updates, actor) => {
    if (!isYausActorType(actor?.type)) return;
    const match = /^customResources\.(\d+)(?:\.value)?$/.exec(String(attribute ?? ""));
    if (!match) return;
    const index = Number(match[1]);
    const resources = actor.system.toObject().customResources ?? [];
    const resource = resources[index];
    if (!resource) return false;
    const current = Math.max(0, Number(resource.value) || 0);
    let next = isDelta ? current + Number(value) : Number(value);
    if (!Number.isFinite(next)) return false;
    const max = resourceMaxValue(resource, actor);
    if (isBar && max !== null) {
      next = Math.min(Math.max(0, next), max);
    } else {
      next = Math.max(0, next);
    }
    resources[index] = { ...resource, value: Math.trunc(next) };
    delete updates[`system.${attribute}`];
    updates["system.customResources"] = resources;
    return true;
  });

  foundry.documents.collections.Actors.registerSheet(SYSTEM_ID, YausActorSheet, {
    types: [...ACTOR_TYPES],
    makeDefault: true,
    label: "YAUS.ActorSheet"
  });
  foundry.documents.collections.Items.registerSheet(SYSTEM_ID, YausItemSheet, {
    types: ["weapon", "armor", "clothing", "misc"],
    makeDefault: true,
    label: "YAUS.ItemSheet.Title"
  });

  registerSettings(() => {
    // Includes first creation of a world setting and changes made by another GM.
    if (!game.ready) return;
    applyGlobalAppearance();
    actionOverlay.applyTheme();
    if (actionOverlay.initialized) void actionOverlay.render();
    void battlefieldOverlay.refresh();
    // A placed, unlinked NPC can have an open synthetic sheet outside game.actors.
    const actors = new Set(game.actors);
    for (const token of canvas?.tokens?.placeables ?? []) {
      if (token.actor?.isToken) actors.add(token.actor);
    }
    for (const actor of actors) {
      if (isYausActorType(actor.type) && actor.sheet?.rendered) actor.sheet.render();
    }
  });
  game.settings.registerMenu(SYSTEM_ID, SETTINGS_MENU_ID, {
    name: "YAUS.Settings.Menu.Name",
    label: "YAUS.Settings.Menu.Label",
    hint: "YAUS.Settings.Menu.Hint",
    icon: "fa-solid fa-dice-d6",
    type: YausSettingsApp,
    restricted: true
  });

  CONFIG.YAUS = {
    systemId: SYSTEM_ID,
    baseParameterCount: baseParameterCount(getParameterDefinitions())
  };
});

Hooks.on("getSceneControlButtons", controls => {
  controls.yausBattle = {
    name: "yausBattle",
    order: 1000,
    title: "YAUS.Battle.Title",
    icon: "fa-solid fa-sword",
    visible: true,
    tools: {
      toggleBattlefield: {
        name: "toggleBattlefield",
        order: 1,
        title: "YAUS.Battle.Toggle",
        icon: "fa-solid fa-sword",
        button: true,
        onChange: () => battlefieldOverlay.toggle()
      },
      showAllPlayers: {
        name: "showAllPlayers",
        order: 2,
        title: "YAUS.Battle.ShowAll",
        icon: "fa-solid fa-users",
        button: true,
        onChange: () => battlefieldOverlay.showAllPlayers()
      }
    }
  };
});

Hooks.on("canvasReady", () => {
  battlefieldOverlay.refresh();
  actionOverlay.refresh();
  YausRollDialog.refreshTargets();
});
Hooks.on("canvasPan", () => battlefieldOverlay.applyPinnedPosition());
Hooks.on("canvasTearDown", () => battlefieldOverlay.hide());
Hooks.on("renderSceneControls", () => battlefieldOverlay.updateControlState());
Hooks.on("targetToken", user => {
  if (user.id !== game.user.id) return;
  battlefieldOverlay.refresh();
  YausRollDialog.refreshTargets();
});
Hooks.on("renderHotbar", () => actionOverlay.applyMode());
Hooks.on("controlToken", (token, controlled) => {
  // Canvas initialization controls every owned token in turn. Only a
  // deliberate selection should replace the saved unlinked NPC.
  if (!canvas.loading) actionOverlay.noteToken(token, controlled);
});

Hooks.on("updateScene", scene => {
  if (scene.id !== canvas.scene?.id) return;
  battlefieldOverlay.refresh();
  YausRollDialog.refreshTargets();
});

Hooks.on("createToken", token => {
  if (token.parent?.id !== canvas.scene?.id) return;
  battlefieldOverlay.refresh();
  actionOverlay.refresh();
});
Hooks.on("updateActor", actor => {
  battlefieldOverlay.refresh();
  actionOverlay.noteActorUpdate(actor);
  YausRollDialog.refreshTargets();
});
Hooks.on("createActor", () => actionOverlay.refresh());
Hooks.on("deleteActor", actor => actionOverlay.noteActorDeleted(actor));

Hooks.on("updateToken", (token, changes) => {
  if (token.parent?.id !== canvas.scene?.id) return;
  if (
    !("name" in changes)
    && !("texture" in changes)
    && !("actorId" in changes)
    && !("actorLink" in changes)
    && !("disposition" in changes)
    && !("hidden" in changes)
  ) return;
  if (!canSeeBattlefieldToken(token) && token.object?.isTargeted) {
    token.object.setTarget(false, { releaseOthers: false });
  }
  battlefieldOverlay.refresh();
  actionOverlay.refresh();
  YausRollDialog.refreshTargets();
});

Hooks.on("deleteToken", async token => {
  if (token.parent?.id === canvas.scene?.id) {
    actionOverlay.refresh();
    YausRollDialog.refreshTargets();
  }
  if (game.user.isGM) {
    try {
      await forgetBattlefieldTokens(token.parent, [token.id]);
    } catch (error) {
      console.error("YAUS | Failed to clean up battlefield token", error);
    }
  }
  battlefieldOverlay.refresh();
});

Hooks.on("createActor", actor => {
  if (!isYausActorType(actor?.type)) return;
  if (!game.user.isGM && !actor.isOwner) return;
  void syncActorTokenIcons(actor);
});

Hooks.on("updateActor", actor => {
  if (!isYausActorType(actor?.type)) return;
  if (!game.user.isGM && !actor.isOwner) return;
  void syncActorTokenIcons(actor);
});

Hooks.on("createCombat", () => battlefieldOverlay.refresh());
Hooks.on("updateCombat", () => battlefieldOverlay.refresh());
Hooks.on("deleteCombat", () => battlefieldOverlay.refresh());
Hooks.on("combatStart", () => battlefieldOverlay.refresh());

Hooks.on("preCreateScene", (scene, data) => {
  const update = {};
  if (foundry.utils.getProperty(data, "tokenVision") === undefined) {
    update.tokenVision = false;
  }
  if (foundry.utils.getProperty(data, "fog.mode") === undefined) {
    update.fog = { mode: CONST.FOG_EXPLORATION_MODES.DISABLED };
  }
  if (foundry.utils.getProperty(data, "grid.type") === undefined) {
    update.grid = { type: CONST.GRID_TYPES.GRIDLESS };
  }
  if (foundry.utils.getProperty(data, "environment.globalLight.enabled") === undefined) {
    update.environment = { globalLight: { enabled: true } };
  }
  if (!foundry.utils.isEmpty(update)) scene.updateSource(update);
});

Hooks.on("preCreateActor", (actor, data) => {
  if (!isYausActorType(actor.type)) return;

  const definitions = getParameterDefinitions();
  const sourceParameters = actor.system?.parameters ?? {};
  const parameters = materializeParameterValues(sourceParameters, definitions);
  const isCharacter = actor.type === "character";
  const update = { "system.parameters": parameters };
  if (foundry.utils.getProperty(data, "prototypeToken.actorLink") === undefined) {
    update["prototypeToken.actorLink"] = actorTokensAreLinked(actor.type);
  }
  const providedTokenName = foundry.utils.getProperty(data, "prototypeToken.name");
  if (providedTokenName === undefined || String(providedTokenName).trim() === "") {
    update["prototypeToken.name"] = inheritedTokenName(actor);
  }
  const providedSkills = foundry.utils.getProperty(data, "system.skills") !== undefined;
  const defaultSkills = !providedSkills && !(actor.system.skills?.length)
    ? actorSkillsFromDefaults(getDefaultSkills())
    : [];
  if (defaultSkills.length) {
    update["system.skills"] = defaultSkills;
  }
  if (isNpcActorType(actor.type)) {
    const sourceAttacks = foundry.utils.getProperty(data, "system.attacks");
    const attacks = Array.isArray(sourceAttacks)
      ? sourceAttacks
      : Array.from(actor.system?.attacks ?? []);
    if (!attacks.some(attack => attack?.baseAttack)) {
      update["system.attacks"] = [...attacks, baseNpcAttackData()];
    }
  }
  const effectTotals = collectEffectTotals({
    skills: defaultSkills.length ? defaultSkills : actor.system.skills ?? [],
    features: actor.system.features ?? [],
    equipment: actor.system.equipment ?? []
  });
  const effectiveParameters = Object.fromEntries(
    Object.entries(parameters).map(([id, value]) => [
      id,
      Math.max(0, value + Number(effectTotals.parameters[id] ?? 0))
    ])
  );

  if (isCharacter && foundry.utils.getProperty(data, "system.creation.parameterPoints") === undefined) {
    update["system.creation.parameterPoints"] = getStartingParameterPoints();
    update["system.creation.skillPoints"] = getStartingSkillPoints();
  }

  if (foundry.utils.getProperty(data, "system.resources.health.value") === undefined) {
    const derived = computeDerived({
      definitions,
      parameters: effectiveParameters,
      defenseBase: 9,
      modifiers: {
        health: actor.system?.resources?.health?.modifier ?? 0,
        stress: actor.system?.resources?.stress?.modifier ?? 0,
        defense: actor.system?.resources?.defense?.modifier ?? 0,
        initiative: actor.system?.resources?.initiative?.modifier ?? 0
      }
    });
    update["system.resources.health.value"] = Math.max(
      0,
      derived.healthMax + Number(effectTotals.stats.healthMax ?? 0)
    );
  }

  actor.updateSource(update);
});

Hooks.on("updateSetting", setting => {
  if (setting?.key === `${SYSTEM_ID}.${SETTING_KEYS.INTERFACE_STYLE}`
    || setting?.key === `${SYSTEM_ID}.${SETTING_KEYS.CASE_FILE_APPEARANCE}`) return;
  if (setting?.key?.startsWith(`${SYSTEM_ID}.`)) {
    applyGlobalAppearance();
    actionOverlay.applyTheme();
    if (setting.key === `${SYSTEM_ID}.${SETTING_KEYS.BATTLEFIELD_MODE}`) {
      void battlefieldOverlay.refresh();
    }
    if (game.user.isGM && (
      setting.key === `${SYSTEM_ID}.${SETTING_KEYS.HIGH_STRESS_ICON_ENABLED}`
      || setting.key === `${SYSTEM_ID}.${SETTING_KEYS.HIGH_STRESS_ICON}`
    )) {
      void syncAllActorTokenIcons();
    }
    for (const actor of game.actors) {
      if (!isYausActorType(actor.type)) continue;
      actor.prepareData();
      if (actor.sheet?.rendered) actor.sheet.render();
    }
  }
});

Hooks.once("ready", async () => {
  patchTokenResourceAttributes();
  await ensureLinkedPrototypeTokens();
  try {
    await migrateEndurancePerLevel();
  } catch (error) {
    console.error("YAUS | Failed to migrate Endurance per-level effect", error);
  }
  try {
    await migrateAcrobaticsDodge();
  } catch (error) {
    console.error("YAUS | Failed to migrate the Acrobatics Dodge default", error);
  }
  try {
    await migrateFistsDamageFormula();
  } catch (error) {
    console.error("YAUS | Failed to migrate the fists damage formula", error);
  }
  try {
    await migrateHighStressIcon();
  } catch (error) {
    console.error("YAUS | Failed to migrate the high-stress icon", error);
  }
  if (game.modules.get("barbrawl")?.active) {
    game.settings.registerMenu(SYSTEM_ID, BAR_BRAWL_MENU_ID, {
      name: "YAUS.BarBrawl.Menu.Name",
      label: "YAUS.BarBrawl.Menu.Name",
      hint: "YAUS.BarBrawl.Menu.Hint",
      icon: "fa-solid fa-chart-bar",
      type: YausBarBrawlSettingsApp,
      restricted: true
    });

    Hooks.on("preCreateActor", (actor, data) => {
      if (actor._stats?.createdTime) return;
      if (!isYausActorType(actor.type)) return;
      const preset = getBarBrawlDefaults()[actor.type === "unnamedNpc" ? "npc" : actor.type];
      if (!preset) return;
      const normalized = normalizePreset(preset);
      const update = {
        "prototypeToken.flags.barbrawl.resourceBars": normalized.bars,
        "prototypeToken.bar1.attribute": normalized.nativeBar1 || null,
        "prototypeToken.bar2.attribute": normalized.nativeBar2 || null
      };
      if (Number.isFinite(normalized.displayBars)) {
        update["prototypeToken.displayBars"] = normalized.displayBars;
      }
      actor.updateSource(update);
    });
  }

  try {
    if (game.user.isGM
      && game.settings.get(SYSTEM_ID, SETTING_KEYS.COLOR_THEME_PRESET) === "default") {
      const preset = COLOR_THEME_PRESETS.transparentDark;
      await game.settings.set(SYSTEM_ID, SETTING_KEYS.ACTION_OVERLAY_THEME, preset.overlay);
      await game.settings.set(SYSTEM_ID, SETTING_KEYS.DIALOG_THEME, preset.dialog);
      await game.settings.set(SYSTEM_ID, SETTING_KEYS.DEFAULT_THEME, preset.charsheet);
      await game.settings.set(SYSTEM_ID, SETTING_KEYS.COLOR_THEME_PRESET, "transparentDark");
    }
  } catch (error) {
    console.error("YAUS | Failed to migrate the default color theme", error);
  }
  applyGlobalAppearance();
  actionOverlay.initialize();
  if (game.user.isGM) void syncAllActorTokenIcons();
  const definitions = getParameterDefinitions();
  const missing = [...game.actors].filter(actor => {
    if (!isYausActorType(actor.type)) return false;
    return definitions.some(definition => {
      return actor.system.parameters?.[definition.id] === undefined;
    });
  });
  if (missing.length) {
    console.info(`${SYSTEM_TITLE} | ${missing.length} actor(s) use fallback values for newly added parameters.`);
  }

  game.yaus = Object.freeze({
    systemId: SYSTEM_ID,
    getParameterDefinitions,
    getDefaultTheme,
    parameterMinimum
  });

  initializePhaseClockIntegration();
  console.log(`${SYSTEM_TITLE} | Ready`);
});

// Stable global namespace for debugging and future phases.
globalThis.YAUS = globalThis.YAUS ?? {};
globalThis.YAUS.systemId = SYSTEM_ID;
