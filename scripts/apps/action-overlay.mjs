import { activateVitalMeters, customMeterStyle, fateMarks, meterStyle, overlayCaptions } from "../helpers/case-file.mjs";
import { ACTOR_TYPES, SYSTEM_ID } from "../config.mjs";
import { resourceMaxValue, sortedResourceEntries } from "../helpers/resources.mjs";
import { equippedAttackRows } from "../helpers/equipment-order.mjs";
import {
  customAttackData,
  fistsAttackData,
  weaponAttackData
} from "../helpers/items.mjs";
import { getActionOverlayTheme, getInterfaceStyle } from "../settings.mjs";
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
import { YausFateSpendingDialog } from "./fate-spending-dialog.mjs";
import { rollClearDice, rollJustD6 } from "../services/quick-rolls.mjs";

const { renderTemplate } = foundry.applications.handlebars;
const { DialogV2 } = foundry.applications.api;

function actorTypeLabel(actor) {
  return game.i18n.localize(`TYPES.Actor.${actor.type}`);
}

// Preserve existing world actor IDs. Unlinked siblings share that ID, so
// their selection must also identify the scene and token.
function actorKey(actor) {
  return actor?.token ? actor.uuid : actor?.id ?? null;
}

function actorLabel(actor) {
  return actor.token?.name || actor.name;
}

function canSelect(actor) {
  if (!actor || !ACTOR_TYPES.includes(actor.type)) return false;
  if (!game.user.isGM && !actor.isOwner) return false;
  if (!actor.token) return true;
  const token = globalThis.canvas?.scene?.tokens?.get(actor.token.id);
  return Boolean(token && (game.user.isGM || !token.hidden) && token.actor === actor);
}

function actorForKey(key) {
  if (!key) return null;
  const tokenId = /^Scene\.[^.]+\.Token\.([^.]+)\.Actor\.[^.]+$/.exec(key)?.[1];
  const actor = tokenId
    ? globalThis.canvas?.scene?.tokens?.get(tokenId)?.actor
    : game.actors.get(key);
  return actorKey(actor) === key && canSelect(actor) ? actor : null;
}

function stepResource(current, max, step) {
  if (step < 0) return Math.max(0, current - 1);
  return max === null || current < max ? current + 1 : current;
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
    this.resolveActor();
    this.render();
  }

  getSelectableActors() {
    const actors = game.actors.filter(canSelect);
    for (const token of globalThis.canvas?.scene?.tokens?.values() ?? []) {
      if (token.actorLink || (!game.user.isGM && token.hidden)) continue;
      const actor = token.actor;
      if (actor?.token && canSelect(actor)) actors.push(actor);
    }
    return actors.sort((left, right) => actorLabel(left).localeCompare(actorLabel(right)));
  }

  resolveActor() {
    const saved = this.actorId;
    let actor = actorForKey(saved);
    // Keep an unavailable token selected by UUID, with an empty panel.
    // canvasReady (or returning to its scene) can resolve it again safely.
    if (!actor && saved?.startsWith("Scene.")) {
      this.actor = null;
      return null;
    }

    if (!actor && game.user.isGM) {
      actor = globalThis.canvas?.tokens?.controlled
        ?.map(token => token.actor)
        .find(canSelect) ?? null;
    }
    if (!actor && !game.user.isGM) {
      const owned = this.getSelectableActors();
      actor = owned.find(entry => entry.type === "character") ?? owned[0] ?? null;
    }

    this.actor = actor;
    this.actorId = actorKey(actor);
    if (actor && this.actorId !== saved) this.persistActor(this.actorId);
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
    if (!canSelect(actor)) return;
    const key = actorKey(actor);
    this.actor = actor;
    if (key !== this.actorId) {
      this.actorId = key;
      this.persistActor(key);
    }
    this.render();
  }

  noteActor(actor) {
    if (actor === this.actor) return;
    this.setActor(actor);
  }

  noteToken(token, controlled) {
    if (controlled) this.setActor(token?.actor);
  }

  noteActorUpdate(actor) {
    // An ownership change on the base actor also affects its synthetic actors.
    if (!actor?.token && this.actorId?.endsWith(`.Actor.${actor?.id}`)) return this.refresh();
    if (!actor || actorKey(actor) !== this.actorId) return;
    if (!canSelect(actor)) return this.refresh();
    this.actor = actor;
    if (this.localUpdate) return;
    this.render();
  }

  noteActorDeleted(actor) {
    if (!this.initialized || !actor) return;
    this.refresh();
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
    // Foundry UI scaling and wrapped actions can resize the panel without a window resize.
    this.panelObserver = new ResizeObserver(() => {
      if (getInterfaceStyle() === "caseFile") this._notifyLayout();
    });
    this.panelObserver.observe(element);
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
    this.panel.dataset.actorKey = actorKey(this.actor) ?? "";
    if (context.caseFile && context.isEditable) {
      const actor = this.actor;
      activateVitalMeters(this.panel, actor, () => this.actor === actor && this._currentPanel());
    }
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
    const fateBar = actor.type === "unnamedNpc" ? null : actionResourceContext({
      id: "fate",
      name: labels.fate,
      path: "system.resources.fate.value",
      value: actor.system.resources.fate.value,
      max: actor.system.derived?.fateMax ?? actor.system.resources.fate.max ?? 0,
      description: labels.fate,
      editable: isEditable
    });
    if (fateBar) {
      fateBar.kind = "fate";
      fateBar.openSpending = isEditable;
    }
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
    const caseFile = getInterfaceStyle() === "caseFile";
    const attackButtons = equippedAttackRows(
      actor.system.attacks ?? [],
      actor.system.equipment ?? [],
      actor.system.equippedOrder ?? [],
      { maxAttacks: 3 }
    );
    if (caseFile) {
      if (fateBar) {
        fateBar.stars = fateMarks(fateBar.value, fateBar.max);
        fateBar.meter = meterStyle(fateBar.value, fateBar.max);
      }
      for (const bar of customResourceBars) {
        bar.meter = customMeterStyle(bar.value, bar.max);
        bar.showDecrease = false;
        bar.showIncrease = false;
      }
    }

    return {
      hasActor: true,
      isEditable,
      showVitalAdjusters: isEditable && !caseFile,
      actorName: actorLabel(actor),
      caseFile,
      portrait: actor.img || actorImg,
      fistsCaption: caseFile ? overlayCaptions(actor, attackButtons) : "",
      actorImg,
      tokenWildcard,
      showActorGear: !game.user.isGM && this.getSelectableActors().length > 1,
      hp: {
        value: hpValue,
        meter: meterStyle(hpValue, hpMax),
        max: hpMax,
        percent: percent(hpValue, hpMax),
        canIncrease: isEditable && hpValue < hpMax,
        canDecrease: isEditable && hpValue > 0
      },
      stress: {
        value: stressValue,
        meter: meterStyle(stressValue, stressMax),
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
      attackButtons,
      labels
    };
  }

  // Rendering is asynchronous. Ignore old inputs still on screen after
  // selection changes, and check live ownership before dispatching actions.
  _currentPanel() {
    return canSelect(this.actor)
      && (!this.panel || this.panel.dataset.actorKey === actorKey(this.actor));
  }

  async _onClick(event) {
    const target = event.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;
    if (action !== "toggleMode" && action !== "selectActor" && !this._currentPanel()) return;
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
      case "openFateSpending": {
        // Keep the number field editable by keyboard and Shift-click.
        if (event.shiftKey && event.target.matches("input")) {
          event.target.select();
          break;
        }
        try {
          const actor = this.actor;
          const current = foundry.applications.instances.get("yaus-fate-spending");
          if (current?.actor === actor) {
            current.bringToFront();
            break;
          }
          if (current) await current.close();
          if (actor === this.actor && this._currentPanel()) {
            await new YausFateSpendingDialog({ actor }).render({ force: true });
          }
        } catch (error) {
          notifyError(error);
        }
        break;
      }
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
      if (!canSelect(this.actor)) return;
      await cycleWildcardTokenImage(this.actor, direction);
      await this.render();
    } catch (error) {
      notifyError(error);
    }
  }

  async applyTokenImage() {
    try {
      const actor = this.actor;
      if (!canSelect(actor)) return;
      const images = await getWildcardTokenImages(actor);
      if (actor !== this.actor || !canSelect(actor)) return;
      if (!images.length) return;
      const image = displayedWildcardTokenImage(actor, images);
      const count = await applyTokenImageToScene(actor, image);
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
      if (!canSelect(this.actor)) return;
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
        const next = stepResource(current, max, step);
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
        const next = stepResource(current, max, step);
        if (next === current) return;
        await this.actor.update({ "system.resources.fate.value": next });
        return;
      }
      const resource = (this.actor.system.customResources ?? [])
        .find(entry => entry.id === resourceId);
      if (!resource) return;
      const current = Math.max(0, Math.trunc(Number(resource.value) || 0));
      const max = resourceMaxValue(resource, this.actor);
      const next = stepResource(current, max, step);
      if (next === current) return;
      await updateResource(this.actor, resource.id, { value: next });
    } catch (error) {
      notifyError(error);
    }
  }

  async _onChange(event) {
    const input = event.target.closest("[data-actor-field]");
    if (!input || !this._currentPanel()) return;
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
      // The actor hook skips local edits. Refresh ticks, warnings and +/- limits too.
      if (getInterfaceStyle() === "caseFile") await this.render();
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
      const key = actorKey(actor);
      const selected = key === this.actorId ? " selected" : "";
      const type = actor.token ? game.i18n.localize("YAUS.Header.Token") : actorTypeLabel(actor);
      return `<option value="${foundry.utils.escapeHTML(key)}"${selected}>${foundry.utils.escapeHTML(actorLabel(actor))} (${foundry.utils.escapeHTML(type)})</option>`;
    }).join("");
    const content = `
      <div class="form-group">
        <label>${foundry.utils.escapeHTML(game.i18n.localize("YAUS.ActionOverlay.ChooseCharacter"))}</label>
        <select name="actorId">${options}</select>
      </div>
    `;
    const result = await DialogV2.input({
      classes: ["dialog", "yaus-confirm"],
      window: { title: game.i18n.localize("YAUS.ActionOverlay.ChooseCharacter") },
      content,
      ok: { label: game.i18n.localize("YAUS.Common.Save") }
    });
    const actor = actorForKey(result?.actorId);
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
    if (!canSelect(this.actor)) return;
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
