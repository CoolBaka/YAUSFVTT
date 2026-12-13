import { ACTOR_TYPES, SYSTEM_ID } from "../config.mjs";
import { resourceMaxValue, sortedResourceEntries } from "../helpers/resources.mjs";
import { equippedAttackRows } from "../helpers/equipment-order.mjs";
import {
  customAttackData,
  fistsAttackData,
  weaponAttackData
} from "../helpers/items.mjs";
import { getActionOverlayTheme } from "../settings.mjs";
import { hexToRgba } from "../helpers/theme.mjs";
import { actionResourceContext } from "../helpers/action-resources.mjs";
import { actorStressState, stressWarningMessage } from "../helpers/actor-conditions.mjs";
import {
  applyTokenImageToScene,
  cycleWildcardTokenImage,
  displayedWildcardTokenImage,
  getWildcardTokenImages,
  isWildcardTokenSource,
  resolveDisplayTokenImage,
  tokenHudWildcardActive
} from "../helpers/token-wildcard.mjs";
import { notifyError } from "../services/actor-state.mjs";
import { updateResource } from "../services/actor-content.mjs";
import { YausRollDialog } from "./roll-dialog.mjs";
import { rollClearDice, rollJustD6 } from "../services/quick-rolls.mjs";

const { renderTemplate } = foundry.applications.handlebars;
const { DialogV2 } = foundry.applications.api;

function actorTypeLabel(actor) {
  return game.i18n.localize(`TYPES.Actor.${actor.type}`);
}

class ActionOverlay {
  constructor() {
    this.element = null;
    this.panel = null;
    this.toggle = null;
    this.actor = null;
    this.actorId = null;
    this.mode = "actions";
    this.initialized = false;
    this.renderToken = 0;
    this.localUpdate = false;
  }

  initialize() {
    if (this.initialized) return;
    this.initialized = true;
    this.mode = game.user.getFlag(SYSTEM_ID, "actionOverlayMode") ?? this.mode ?? "actions";
    this.actorId = game.user.getFlag(SYSTEM_ID, "actionOverlayActorId") ?? this.actorId ?? null;
    this.resolveActor();
    this.build();
    this.applyMode();
    this.render();
  }

  refresh() {
    if (!this.initialized) return;
    if (this.actorId) {
      const actor = game.actors.get(this.actorId);
      if (actor && ACTOR_TYPES.includes(actor.type)
        && (game.user.isGM || actor.isOwner)) {
        this.actor = actor;
      } else {
        this.actor = null;
        this.actorId = null;
        this.resolveActor();
      }
    } else {
      this.resolveActor();
    }
    this.render();
  }

  getSelectableActors() {
    return game.actors
      .filter(actor => {
        if (!ACTOR_TYPES.includes(actor.type)) return false;
        return game.user.isGM || actor.isOwner;
      })
      .sort((left, right) => left.name.localeCompare(right.name));
  }

  resolveActor() {
    let actor = this.actorId ? game.actors.get(this.actorId) : null;
    if (!actor || !ACTOR_TYPES.includes(actor.type)) actor = null;
    if (actor && !game.user.isGM && !actor.isOwner) actor = null;

    if (!actor && game.user.isGM) {
      actor = canvas?.tokens?.controlled
        ?.map(token => token.actor)
        .find(entry => entry && ACTOR_TYPES.includes(entry.type)) ?? null;
    }
    if (!actor && !game.user.isGM) {
      const owned = this.getSelectableActors();
      actor = owned.find(entry => entry.type === "character") ?? owned[0] ?? null;
    }

    this.actor = actor;
    this.actorId = actor?.id ?? null;
    if (actor) this.persistActor(actor.id);
    return actor;
  }

  async persistActor(actorId) {
    try {
      await game.user.setFlag(SYSTEM_ID, "actionOverlayActorId", actorId);
    } catch (error) {
      console.error("YAUS | Failed to persist action overlay actor", error);
    }
  }

  async persistMode() {
    try {
      await game.user.setFlag(SYSTEM_ID, "actionOverlayMode", this.mode);
    } catch (error) {
      console.error("YAUS | Failed to persist action overlay mode", error);
    }
  }

  setActor(actor) {
    const next = actor && ACTOR_TYPES.includes(actor.type) ? actor : null;
    if (!next && !game.user.isGM) return;
    this.actor = next;
    this.actorId = next?.id ?? null;
    if (next) this.persistActor(next.id);
    this.render();
  }

  noteActor(actor) {
    if (!actor || !ACTOR_TYPES.includes(actor.type)) return;
    if (!game.user.isGM && !actor.isOwner) return;
    if (this.actorId === actor.id) return;
    this.setActor(actor);
  }

  noteToken(token, controlled) {
    if (!controlled) return;
    const actor = token?.actor;
    if (!actor || !ACTOR_TYPES.includes(actor.type)) return;
    if (!game.user.isGM && !actor.isOwner) return;
    this.setActor(actor);
  }

  noteActorUpdate(actor) {
    if (!actor || actor.id !== this.actorId) return;
    this.actor = actor;
    if (this.localUpdate) return;
    this.render();
  }

  noteActorDeleted(actor) {
    if (!this.initialized || !actor) return;
    if (actor.id === this.actorId) {
      this.actor = null;
      this.actorId = null;
      this.resolveActor();
    }
    this.render();
  }

  build() {
    if (this.element) return;
    const element = document.createElement("div");
    element.id = "yaus-action-overlay";
    element.innerHTML = `
      <button type="button" class="action-mode-toggle" data-action="toggleMode">/s</button>
      <div class="action-panel" data-action-panel></div>
    `;
    document.body.append(element);
    this.element = element;
    this.toggle = element.querySelector(".action-mode-toggle");
    this.panel = element.querySelector("[data-action-panel]");
    element.addEventListener("click", this._onClick.bind(this));
    element.addEventListener("change", this._onChange.bind(this));
    window.addEventListener("resize", () => {
      if (this.mode === "scripts") this.alignToggleToHotbar();
    });
    this.applyTheme();
  }

  applyTheme() {
    if (!this.element) return;
    const theme = getActionOverlayTheme();
    this.element.style.setProperty(
      "--yaus-action-bg",
      hexToRgba(theme.background, theme.backgroundOpacity)
    );
    this.element.style.setProperty(
      "--yaus-action-field-bg",
      hexToRgba(theme.fieldBackground, theme.fieldOpacity)
    );
    this.element.style.setProperty("--yaus-action-bar-color", theme.barColor);
    this.element.style.setProperty("--yaus-action-hp-bar-color", theme.hpBarColor);
    this.element.style.setProperty("--yaus-action-stress-bar-color", theme.stressBarColor);
    this.element.style.setProperty("--yaus-action-fate-bar-color", theme.fateBarColor);
    this.element.style.setProperty("--yaus-action-custom-bar-color", theme.customBarColor);
    this.element.style.setProperty("--yaus-action-positive-button-color", theme.positiveButtonColor);
    this.element.style.setProperty("--yaus-action-negative-button-color", theme.negativeButtonColor);
    this.element.style.setProperty("--yaus-action-icon-color", theme.iconColor);
    this.element.style.setProperty("--yaus-action-icon-text", theme.iconTextColor);
    this.element.style.setProperty("--yaus-action-button-color", theme.buttonColor);
  }

  applyMode() {
    const actions = this.mode !== "scripts";
    if (this.panel) this.panel.hidden = !actions;
    document.querySelector("#hotbar")?.classList.toggle("yaus-action-hotbar-hidden", actions);
    if (this.element) {
      this.element.classList.toggle("scripts-mode", !actions);
      if (actions) this.element.style.removeProperty("left");
      else this.alignToggleToHotbar();
    }
    if (this.toggle) {
      const label = game.i18n.localize(
        actions ? "YAUS.ActionOverlay.SwitchToScripts" : "YAUS.ActionOverlay.SwitchToActions"
      );
      this.toggle.title = label;
      this.toggle.setAttribute("aria-label", label);
    }
    this._notifyLayout();
  }

  _notifyLayout() {
    document.dispatchEvent(new CustomEvent("yausActionOverlayLayout"));
  }

  alignToggleToHotbar() {
    const hotbar = document.querySelector("#hotbar");
    if (!this.element || !hotbar) return;
    const rect = hotbar.getBoundingClientRect();
    if (!rect.width) return;
    this.element.style.left = `${rect.left}px`;
  }

  toggleMode() {
    this.mode = this.mode === "scripts" ? "actions" : "scripts";
    this.applyMode();
    if (this.mode === "actions") this.render();
    this.persistMode();
  }

  async render() {
    if (!this.element) this.build();
    const token = ++this.renderToken;
    const context = await this._buildContext();
    const content = await renderTemplate(
      `systems/${SYSTEM_ID}/templates/apps/action-overlay.hbs`,
      context
    );
    if (token !== this.renderToken || !this.panel) return;
    this.panel.innerHTML = content;
    this.applyMode();
  }

  async _buildContext() {
    const actor = this.actor;
    const labels = {
      hp: game.i18n.localize("YAUS.Stats.HP"),
      stress: game.i18n.localize("YAUS.Stats.Stress"),
      fate: game.i18n.localize("YAUS.Stats.Fate"),
      defense: game.i18n.localize("YAUS.Stats.Defense"),
      initiative: game.i18n.localize("YAUS.Stats.Initiative"),
      selectTargets: game.i18n.localize("YAUS.ActionOverlay.SelectTargets"),
      selectTokens: game.i18n.localize("YAUS.ActionOverlay.SelectTokens"),
      fists: game.i18n.localize("YAUS.Equipped.Fists"),
      defaultRoll: game.i18n.localize("YAUS.ActionOverlay.DefaultRoll"),
      clearRoll: game.i18n.localize("YAUS.ActionOverlay.ClearRoll"),
      justD6: game.i18n.localize("YAUS.ActionOverlay.JustD6"),
      selectCharacter: game.i18n.localize("YAUS.ActionOverlay.SelectCharacter"),
      chooseCharacter: game.i18n.localize("YAUS.ActionOverlay.ChooseCharacter"),
      changeCharacter: game.i18n.localize("YAUS.ActionOverlay.ChangeCharacter"),
      previousTokenImage: game.i18n.localize("YAUS.Header.PreviousTokenImage"),
      nextTokenImage: game.i18n.localize("YAUS.Header.NextTokenImage"),
      applyTokenImage: game.i18n.localize("YAUS.ActionOverlay.ApplyTokenImage"),
      increaseResource: game.i18n.localize("YAUS.ActionOverlay.IncreaseResource"),
      decreaseResource: game.i18n.localize("YAUS.ActionOverlay.DecreaseResource"),
      startDodge: game.i18n.localize("YAUS.ActionOverlay.StartDodge"),
      stopDodge: game.i18n.localize("YAUS.ActionOverlay.StopDodge")
    };
    if (!actor) {
      return {
        hasActor: false,
        labels
      };
    }

    const isEditable = game.user.isGM || actor.isOwner;
    const naturalResources = sortedResourceEntries(actor.system.customResources ?? [], actor)
      .filter(resource => resource.type === "natural")
      .map(resource => ({
        ...resource,
        path: `system.customResources.${resource.index}.value`
      }));
    const hpMax = Number(
      actor.system.derived?.healthMax
      ?? actor.system.resources.health.max
      ?? 0
    );
    const stressMax = Number(
      actor.system.derived?.stressMax
      ?? actor.system.resources.stress.max
      ?? 0
    );
    const hpValue = Number(actor.system.resources.health.value ?? 0);
    const stressValue = Number(actor.system.resources.stress.value ?? 0);
    const stressState = actorStressState(actor);
    const stressWarning = {
      level: stressState.warning.level,
      active: stressState.warning.level !== "none",
      message: stressWarningMessage(stressState.warning)
    };
    const percent = (value, max) => {
      return max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
    };
    const customResourceBars = naturalResources.map(resource => actionResourceContext({
      id: resource.id,
      name: resource.name,
      path: `system.customResources.${resource.index}.value`,
      value: resource.value,
      max: resource.hasMax ? resource.effectiveMax : null,
      description: resource.description,
      editable: isEditable
    }));
    const fateBar = actionResourceContext({
      id: "fate",
      name: labels.fate,
      path: "system.resources.fate.value",
      value: actor.system.resources.fate.value,
      max: actor.system.derived?.fateMax ?? actor.system.resources.fate.max ?? 0,
      description: labels.fate,
      editable: isEditable
    });
    fateBar.kind = "fate";
    customResourceBars.forEach(resource => {
      resource.kind = "custom";
    });
    const topResources = [fateBar, customResourceBars[1], customResourceBars[3]]
      .filter(Boolean);
    const middleResources = [customResourceBars[0], customResourceBars[2]]
      .filter(Boolean);
    const hasFourthCustomResource = Boolean(customResourceBars[3]);
    const tokenWildcardImages = await getWildcardTokenImages(actor);
    const tokenWildcard = isEditable
      && tokenHudWildcardActive()
      && isWildcardTokenSource(actor.prototypeToken?.texture?.src)
      && tokenWildcardImages.length > 1;
    const actorImg = resolveDisplayTokenImage(actor, tokenWildcardImages);

    return {
      hasActor: true,
      isEditable,
      actorName: actor.name,
      actorImg,
      tokenWildcard,
      showActorGear: !game.user.isGM && this.getSelectableActors().length > 1,
      hp: {
        value: hpValue,
        max: hpMax,
        percent: percent(hpValue, hpMax),
        canIncrease: isEditable && hpValue < hpMax,
        canDecrease: isEditable && hpValue > 0
      },
      stress: {
        value: stressValue,
        max: stressMax,
        percent: percent(stressValue, stressMax),
        warning: stressWarning,
        canIncrease: isEditable && stressValue < stressMax,
        canDecrease: isEditable && stressValue > 0
      },
      fate: fateBar,
      topResources,
      middleResources,
      hasFourthCustomResource,
      dodging: Boolean(actor.system.dodging),
      defense: Number(actor.system.derived?.defense ?? actor.system.resources.defense.total ?? 0),
      initiative: Number(
        actor.system.derived?.initiative
        ?? actor.system.resources.initiative.total
        ?? 0
      ),
      attackButtons: equippedAttackRows(
        actor.system.attacks ?? [],
        actor.system.equipment ?? [],
        actor.system.equippedOrder ?? [],
        { maxAttacks: 3 }
      ),
      labels
    };
  }

  async _onClick(event) {
    const target = event.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;
    switch (action) {
      case "toggleMode":
        await this.toggleMode();
        break;
      case "selectActor":
      case "changeActor":
        await this.chooseActor();
        break;
      case "cycleTokenImage":
        await this.cycleTokenImage(target.dataset.direction);
        break;
      case "applyTokenImage":
        await this.applyTokenImage();
        break;
      case "adjustResource":
        await this.adjustResource(target.dataset.resourceId, target.dataset.delta);
        break;
      case "selectTargets":
        await this.activateTargets();
        break;
      case "selectTokens":
        await this.activateTokens();
        break;
      case "defaultRoll":
        this.openDefaultRoll();
        break;
      case "clearRoll":
        this.openClearRoll();
        break;
      case "justD6":
        this.openJustD6();
        break;
      case "rollFists":
        this.openFistsRoll();
        break;
      case "rollAttack":
        this.openAttackRoll(target.dataset.attackId);
        break;
      case "rollWeapon":
        this.openWeaponRoll(target.dataset.itemId);
        break;
      case "rollEquippedAttack":
        this.openEquippedAttack(target.dataset.kind, target.dataset.id);
        break;
      case "toggleDodge":
        await this.toggleDodge();
        break;
      default:
        break;
    }
  }

  async cycleTokenImage(direction) {
    try {
      if (!this.actor || (!this.actor.isOwner && !game.user.isGM)) return;
      await cycleWildcardTokenImage(this.actor, direction);
      await this.render();
    } catch (error) {
      notifyError(error);
    }
  }

  async applyTokenImage() {
    try {
      if (!this.actor || (!this.actor.isOwner && !game.user.isGM)) return;
      const images = await getWildcardTokenImages(this.actor);
      if (!images.length) return;
      const image = displayedWildcardTokenImage(this.actor, images);
      const count = await applyTokenImageToScene(this.actor, image);
      if (!count) {
        ui.notifications.warn(game.i18n.localize("YAUS.ActionOverlay.NoSceneTokens"));
        return;
      }
      ui.notifications.info(game.i18n.format("YAUS.ActionOverlay.TokenImageApplied", { count }));
    } catch (error) {
      notifyError(error);
    }
  }

  async adjustResource(resourceId, direction) {
    try {
      if (!this.actor || (!this.actor.isOwner && !game.user.isGM)) return;
      const step = Number(direction) < 0 ? -1 : 1;
      if (resourceId === "hp" || resourceId === "stress") {
        const key = resourceId === "hp" ? "health" : "stress";
        const path = `system.resources.${key}.value`;
        const current = Math.max(0, Math.trunc(Number(this.actor.system.resources[key]?.value) || 0));
        const max = Math.max(0, Math.trunc(Number(
          this.actor.system.derived?.[`${key}Max`]
          ?? this.actor.system.resources[key]?.max
          ?? 0
        ) || 0));
        const next = Math.max(0, Math.min(max, current + step));
        if (next === current) return;
        await this.actor.update({ [path]: next });
        return;
      }
      if (resourceId === "fate") {
        const current = Math.max(0, Math.trunc(Number(this.actor.system.resources.fate.value) || 0));
        const max = Math.max(0, Math.trunc(Number(
          this.actor.system.derived?.fateMax
          ?? this.actor.system.resources.fate.max
          ?? 0
        ) || 0));
        const next = Math.max(0, Math.min(max, current + step));
        if (next === current) return;
        await this.actor.update({ "system.resources.fate.value": next });
        return;
      }
      const resource = (this.actor.system.customResources ?? [])
        .find(entry => entry.id === resourceId);
      if (!resource) return;
      const current = Math.max(0, Math.trunc(Number(resource.value) || 0));
      const max = resourceMaxValue(resource, this.actor);
      const next = Math.max(0, max === null ? current + step : Math.min(max, current + step));
      if (next === current) return;
      await updateResource(this.actor, resource.id, { value: next });
    } catch (error) {
      notifyError(error);
    }
  }

  async _onChange(event) {
    const input = event.target.closest("[data-actor-field]");
    if (!input || !this.actor) return;
    const value = Number(input.value);
    if (!Number.isInteger(value) || value < 0) {
      this.render();
      return;
    }
    this.localUpdate = true;
    try {
      const field = String(input.dataset.actorField ?? "");
      const resourceMatch = /^system\.customResources\.(\d+)\.value$/.exec(field);
      if (resourceMatch) {
        const resource = (this.actor.system.customResources ?? [])[Number(resourceMatch[1])];
        if (!resource) return;
        await updateResource(this.actor, resource.id, { value });
      } else {
        await this.actor.update({ [field]: value });
      }
      this.updateBarFill(input);
    } catch (error) {
      notifyError(error);
      this.render();
    } finally {
      this.localUpdate = false;
    }
  }

  updateBarFill(input) {
    const stat = input.closest(".action-bar-stat");
    const fill = stat?.querySelector(".action-bar-fill");
    const maxText = stat?.querySelector(".action-bar-max")?.textContent ?? "";
    const max = Number(maxText.replace(/[^\d.-]/g, ""));
    if (!fill || !Number.isFinite(max)) return;
    const percent = max > 0
      ? Math.max(0, Math.min(100, Math.round((Number(input.value) / max) * 100)))
      : 0;
    fill.style.width = `${percent}%`;
  }

  async chooseActor() {
    const actors = this.getSelectableActors();
    if (!actors.length) {
      ui.notifications.warn(game.i18n.localize("YAUS.ActionOverlay.NoCharacters"));
      return;
    }
    if (actors.length === 1) {
      this.setActor(actors[0]);
      return;
    }
    const options = actors.map(actor => {
      const selected = actor.id === this.actorId ? " selected" : "";
      return `<option value="${actor.id}"${selected}>${foundry.utils.escapeHTML(actor.name)} (${foundry.utils.escapeHTML(actorTypeLabel(actor))})</option>`;
    }).join("");
    const content = `
      <div class="form-group">
        <label>${foundry.utils.escapeHTML(game.i18n.localize("YAUS.ActionOverlay.ChooseCharacter"))}</label>
        <select name="actorId">${options}</select>
      </div>
    `;
    const result = await DialogV2.input({
      window: { title: game.i18n.localize("YAUS.ActionOverlay.ChooseCharacter") },
      content,
      ok: { label: game.i18n.localize("YAUS.Common.Save") }
    });
    const actor = result?.actorId ? game.actors.get(result.actorId) : null;
    if (actor) this.setActor(actor);
  }

  async activateTargets() {
    try {
      await ui.controls.activate({ control: "tokens", tool: "target" });
    } catch (error) {
      notifyError(error);
    }
  }

  async activateTokens() {
    try {
      await ui.controls.activate({ control: "tokens", tool: "select" });
    } catch (error) {
      notifyError(error);
    }
  }

  openDefaultRoll() {
    if (!this.actor) return;
    new YausRollDialog({ actor: this.actor }).render({ force: true });
  }

  async toggleDodge() {
    if (!this.actor) return;
    if (!game.user.isGM && !this.actor.isOwner) return;
    this.localUpdate = true;
    try {
      await this.actor.update({
        "system.dodging": !Boolean(this.actor.system.dodging)
      });
    } catch (error) {
      notifyError(error);
    } finally {
      this.localUpdate = false;
      await this.render();
    }
  }

  async openClearRoll() {
    if (!this.actor) return;
    try {
      await rollClearDice(this.actor);
    } catch (error) {
      notifyError(error);
    }
  }

  async openJustD6() {
    if (!this.actor) return;
    try {
      await rollJustD6(this.actor);
    } catch (error) {
      notifyError(error);
    }
  }

  openFistsRoll() {
    if (!this.actor) return;
    const data = fistsAttackData(this.actor);
    if (!data) return;
    new YausRollDialog({
      actor: this.actor,
      parameterId: data.parameterId,
      skillId: data.skillId,
      modifier: data.modifier,
      damageMode: "fists",
      parameterIds: ["agi", "str"],
      melee: true,
      attack: true,
      attackName: game.i18n.localize("YAUS.Equipped.Fists")
    }).render({ force: true });
  }

  openEquippedAttack(kind, id) {
    if (kind === "weapon") {
      this.openWeaponRoll(id);
      return;
    }
    this.openAttackRoll(id);
  }

  openAttackRoll(attackId) {
    if (!this.actor) return;
    const attack = (this.actor.system.attacks ?? []).find(entry => entry.id === attackId);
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
  }

  openWeaponRoll(itemId) {
    if (!this.actor) return;
    const item = (this.actor.system.equipment ?? []).find(entry => entry.id === itemId);
    if (!item) return;
    const data = weaponAttackData(item, this.actor);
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
      attackName: item.name,
      crit: data.crit
    }).render({ force: true });
  }
}

export const actionOverlay = new ActionOverlay();
