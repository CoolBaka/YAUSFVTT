import {
  BATTLEFIELD_FIELDS,
  SYSTEM_ID
} from "../config.mjs";
import {
  getBattlefieldState,
  isBattlefieldDistanceField
} from "../helpers/battlefield.mjs";
import {
  moveTokenInBattlefield,
  placeTokensInBattlefield,
  removeTokensFromBattlefield,
  saveBattlefieldCanvasPosition,
  saveBattlefieldPosition,
  setBattlefieldPinned,
  showBattlefieldForAll,
  startBattlefield,
  stopBattlefield
} from "../services/battlefield.mjs";
import { notifyError } from "../services/actor-state.mjs";

const { renderTemplate } = foundry.applications.handlebars;

class BattlefieldOverlay {
  constructor() {
    this.element = null;
    this.drag = null;
    this.localHidden = false;
    this.lastShowAllNonce = 0;
    this.lastPinned = false;
    this._canvasDropHandlerInstalled = false;
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onWindowResize = this._onWindowResize.bind(this);
    window.addEventListener("resize", this._onWindowResize);
  }

  get scene() {
    return canvas?.scene ?? null;
  }

  async toggle() {
    if (!game.user.isGM) {
      ui.notifications.warn(game.i18n.localize("YAUS.Battle.GmOnly"));
      return;
    }
    if (!canvas?.ready || !this.scene) return;
    const state = getBattlefieldState(this.scene);
    try {
      if (state.active) {
        await stopBattlefield(this.scene);
        this.localHidden = false;
        this.hide();
      } else {
        this.localHidden = false;
        await startBattlefield(this.scene);
        await this.refresh();
      }
      this.updateControlState();
    } catch (error) {
      notifyError(error);
    }
  }

  async showAllPlayers() {
    if (!game.user.isGM) {
      ui.notifications.warn(game.i18n.localize("YAUS.Battle.GmOnly"));
      return;
    }
    if (!canvas?.ready || !this.scene) return;
    try {
      await showBattlefieldForAll(this.scene);
      this.localHidden = false;
      await this.refresh();
      this.updateControlState();
    } catch (error) {
      notifyError(error);
    }
  }

  hideLocally() {
    this.localHidden = true;
    this.hide();
    this.updateControlState();
  }

  async refresh() {
    if (!canvas?.ready || !this.scene) {
      this.hide();
      this.updateControlState();
      return;
    }
    const state = getBattlefieldState(this.scene);
    if (state.showAllNonce !== this.lastShowAllNonce) {
      this.lastShowAllNonce = state.showAllNonce;
      this.localHidden = false;
    }
    if (state.pinned !== this.lastPinned) {
      this.lastPinned = state.pinned;
      if (state.pinned) this.localHidden = false;
    }
    if (!state.active || this.localHidden) {
      this.hide();
      this.updateControlState();
      return;
    }
    try {
      await this.render(state);
    } catch (error) {
      notifyError(error);
    }
    this.updateControlState();
  }

  hide() {
    document.removeEventListener("pointermove", this._onPointerMove);
    this.element?.remove();
    this.element = null;
    this.drag = null;
  }

  updateControlState() {
    const active = this.scene ? getBattlefieldState(this.scene).active : false;
    const root = ui.controls?.element;
    if (!root) return;
    root
      .querySelectorAll(
        'button.layer[data-control="yausBattle"], button.tool[data-tool="toggleBattlefield"]'
      )
      .forEach(button => button.classList.toggle("yaus-battle-active", active));
  }

  installCanvasDropHandler() {
    if (this._canvasDropHandlerInstalled) return;
    const TokenClass = CONFIG.Token?.objectClass;
    const original = TokenClass?.prototype?._onDragLeftDrop;
    if (typeof original !== "function") return;
    TokenClass.prototype._onDragLeftDrop = function(event) {
      if (battlefieldOverlay.tryHandleCanvasTokenDrop(event, this)) return;
      return original.call(this, event);
    };
    this._canvasDropHandlerInstalled = true;
  }

  tryHandleCanvasTokenDrop(event, token) {
    if (!game.user.isGM || !this.element || !this.scene) return false;
    const state = getBattlefieldState(this.scene);
    if (!state.active) return false;
    const point = event.global ?? event.client ?? null;
    const x = Number(event.clientX ?? point?.x);
    const y = Number(event.clientY ?? point?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    const rect = this.element.getBoundingClientRect();
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
      return false;
    }
    const slot = document.elementFromPoint(x, y)?.closest?.("[data-battlefield-slot]");
    if (!slot) return false;
    const tokenDocuments = (event.interactionData?.clones ?? [])
      .map(clone => clone._original?.document)
      .filter(Boolean);
    if (!tokenDocuments.length && token?.document) {
      tokenDocuments.push(token.document);
    }
    if (!tokenDocuments.length) return false;
    if (event.interactionData) event.interactionData.dropped = true;
    token.layer?.clearPreviewContainer?.();
    void this._placeTokenDocuments(slot.dataset.field, tokenDocuments);
    return true;
  }

  async _placeTokenDocuments(field, tokenDocuments) {
    if (!game.user.isGM || !this.scene) return;
    try {
      await placeTokensInBattlefield(
        this.scene,
        field,
        tokenDocuments.map(token => token.id)
      );
      await this.refresh();
    } catch (error) {
      notifyError(error);
    }
  }

  async render(state) {
    const scene = this.scene;
    if (!scene) return;
    if (!this.element) {
      this.element = document.createElement("div");
      this.element.className = "yaus-battlefield-overlay";
      this.element.addEventListener("click", this._onClick.bind(this));
      this.element.addEventListener("dragstart", this._onDragStart.bind(this));
      this.element.addEventListener("dragover", this._onDragOver.bind(this));
      this.element.addEventListener("dragleave", this._onDragLeave.bind(this));
      this.element.addEventListener("drop", this._onDrop.bind(this));
      this.element.addEventListener("pointerdown", this._onPointerDown.bind(this));
      document.body.append(this.element);
    } else if (!this.element.isConnected) {
      document.body.append(this.element);
    }
    this.element.classList.toggle("readonly", !game.user.isGM);
    this.element.classList.toggle("pinned", Boolean(state.pinned));
    const context = this._buildContext(scene, state);
    const content = await renderTemplate(
      `systems/${SYSTEM_ID}/templates/apps/battlefield.hbs`,
      context
    );
    if (!this.element) return;
    this.element.innerHTML = content;
    this._applyPosition(state);
  }

  _buildContext(scene, state) {
    const notInBattle = BATTLEFIELD_FIELDS.find(field => field.id === "notInBattle");
    const distanceFields = BATTLEFIELD_FIELDS.filter(field => {
      return isBattlefieldDistanceField(field.id);
    });
    return {
      isGM: game.user.isGM,
      pinned: Boolean(state.pinned),
      notInBattle: this._buildField(scene, state, notInBattle),
      distanceFields: distanceFields.map(field => this._buildField(scene, state, field)),
      combat: this._combatContext(state)
    };
  }

  _buildField(scene, state, field) {
    const tokens = (state.slots[field.id] ?? [])
      .map(id => scene.tokens.get(id))
      .filter(token => token && (game.user.isGM || !token.hidden));
    const columns = field.slots;
    const fieldIndex = BATTLEFIELD_FIELDS.findIndex(entry => entry.id === field.id);
    const rows = [];

    if (field.id === "notInBattle") {
      const totalSlots = Math.max(2, tokens.length + 1);
      const rowCount = Math.ceil(totalSlots / columns);
      for (let rowIndex = 0; rowIndex < rowCount; rowIndex++) {
        const rowSlots = Math.min(columns, totalSlots - (rowIndex * columns));
        const slots = [];
        for (let column = 0; column < rowSlots; column++) {
          const index = rowIndex * columns + column;
          slots.push({
            field: field.id,
            index,
            token: this._tokenContext(tokens[index], fieldIndex)
          });
        }
        rows.push({ index: rowIndex, slots });
      }
    } else {
      const rowCount = Math.floor(tokens.length / columns) + 1;
      for (let rowIndex = 0; rowIndex < rowCount; rowIndex++) {
        const slots = [];
        for (let column = 0; column < columns; column++) {
          const index = rowIndex * columns + column;
          slots.push({
            field: field.id,
            index,
            token: this._tokenContext(tokens[index], fieldIndex)
          });
        }
        rows.push({ index: rowIndex, slots });
      }
    }

    return {
      id: field.id,
      label: game.i18n.localize(field.labelKey),
      columns,
      rows
    };
  }

  _tokenContext(token, fieldIndex) {
    if (!token) return null;
    const actor = token.actor;
    const hpValue = Number(actor?.system?.resources?.health?.value ?? 0);
    const hpMax = Number(
      actor?.system?.derived?.healthMax
      ?? actor?.system?.resources?.health?.max
      ?? 0
    );
    const defense = Number(
      actor?.system?.derived?.defense
      ?? actor?.system?.resources?.defense?.total
      ?? 0
    );
    const initiative = Number(
      actor?.system?.derived?.initiative
      ?? actor?.system?.resources?.initiative?.total
      ?? 0
    );
    return {
      id: token.id,
      name: token.name ?? actor?.name ?? "",
      img: token.texture?.src ?? actor?.img ?? "",
      targeted: Boolean(token.object?.isTargeted),
      hp: {
        value: hpValue,
        max: hpMax,
        percent: hpMax > 0
          ? Math.max(0, Math.min(100, Math.round((hpValue / hpMax) * 100)))
          : 0,
        text: `${hpValue} / ${hpMax}`
      },
      defense: Number.isFinite(defense) ? defense : 0,
      initiative: Number.isFinite(initiative) ? initiative : 0,
      canMoveLeft: fieldIndex > 0,
      canMoveRight: fieldIndex >= 0 && fieldIndex < BATTLEFIELD_FIELDS.length - 1
    };
  }

  _combatContext(state) {
    const combat = state.combatId ? game.combats.get(state.combatId) : null;
    if (!combat) return null;
    return {
      id: combat.id,
      name: combat.name,
      round: combat.round,
      started: combat.started
    };
  }

  _applyPosition(state) {
    if (!this.element) return;
    if (state?.pinned && state.canvasPosition) {
      this._applyPinnedCanvasPosition(state.canvasPosition);
      return;
    }
    const margin = 8;
    const position = state?.position;
    const rect = this.element.getBoundingClientRect();
    const maxLeft = Math.max(margin, window.innerWidth - rect.width - margin);
    const maxTop = Math.max(margin, window.innerHeight - rect.height - margin);
    const left = position?.left ?? Math.max(margin, (window.innerWidth - rect.width) / 2);
    const top = position?.top ?? Math.max(margin, 72);
    this.element.style.left = `${Math.min(maxLeft, Math.max(margin, left))}px`;
    this.element.style.top = `${Math.min(maxTop, Math.max(margin, top))}px`;
  }

  _applyPinnedCanvasPosition(canvasPosition) {
    if (!this.element || !canvas?.ready || !canvasPosition) return;
    const client = canvas.clientCoordinatesFromCanvas({
      x: Number(canvasPosition.x) || 0,
      y: Number(canvasPosition.y) || 0
    });
    this.element.style.left = `${client.x}px`;
    this.element.style.top = `${client.y}px`;
  }

  applyPinnedPosition() {
    if (!this.element || !this.scene) return;
    const state = getBattlefieldState(this.scene);
    if (!state.pinned) return;
    this._applyPinnedCanvasPosition(state.canvasPosition);
  }

  _onWindowResize() {
    if (!this.element || !this.scene) return;
    this._applyPosition(getBattlefieldState(this.scene));
  }

  async _togglePinned() {
    if (!game.user.isGM || !this.scene || !this.element || !canvas?.ready) return;
    const state = getBattlefieldState(this.scene);
    const rect = this.element.getBoundingClientRect();
    try {
      if (state.pinned) {
        await setBattlefieldPinned(this.scene, false, {
          position: { left: rect.left, top: rect.top }
        });
      } else {
        const canvasPosition = canvas.canvasCoordinatesFromClient({
          x: rect.left,
          y: rect.top
        });
        await setBattlefieldPinned(this.scene, true, { canvasPosition });
      }
      await this.refresh();
    } catch (error) {
      notifyError(error);
    }
  }

  async _onClick(event) {
    const pin = event.target.closest("[data-battlefield-pin]");
    if (pin) {
      event.preventDefault();
      if (!game.user.isGM || !this.scene) return;
      await this._togglePinned();
      return;
    }

    const close = event.target.closest("[data-battlefield-close]");
    if (close) {
      event.preventDefault();
      if (game.user.isGM && this.scene && getBattlefieldState(this.scene).active) {
        ui.notifications.warn(game.i18n.localize("YAUS.Battle.CloseWhileActive"));
        return;
      }
      this.hideLocally();
      return;
    }

    const remove = event.target.closest("[data-battlefield-remove]");
    if (remove) {
      if (!game.user.isGM) return;
      event.preventDefault();
      try {
        await removeTokensFromBattlefield(this.scene, [remove.dataset.tokenId]);
        await this.refresh();
      } catch (error) {
        notifyError(error);
      }
      return;
    }

    const move = event.target.closest("[data-battlefield-move]");
    if (move) {
      if (!game.user.isGM) return;
      event.preventDefault();
      try {
        await moveTokenInBattlefield(
          this.scene,
          move.dataset.tokenId,
          move.dataset.battlefieldMove
        );
        await this.refresh();
      } catch (error) {
        notifyError(error);
      }
      return;
    }

    const tokenChip = event.target.closest("[data-battlefield-token]");
    if (tokenChip) {
      event.preventDefault();
      const targeting = game.activeTool === "target"
        || ui.controls?.tool?.name === "target";
      if (targeting) {
        this._toggleTokenTarget(event, tokenChip.dataset.tokenId);
      } else {
        this._selectToken(tokenChip.dataset.tokenId);
      }
      return;
    }

    if (!game.user.isGM) return;
    const slot = event.target.closest("[data-battlefield-slot]");
    if (!slot || slot.classList.contains("filled")) return;
    event.preventDefault();
    const tokens = canvas.tokens.controlled.map(token => token.document);
    if (!tokens.length) {
      ui.notifications.info(game.i18n.localize("YAUS.Battle.SelectTokens"));
      return;
    }
    try {
      await placeTokensInBattlefield(
        this.scene,
        slot.dataset.field,
        tokens.map(token => token.id)
      );
      await this.refresh();
    } catch (error) {
      notifyError(error);
    }
  }

  _selectToken(tokenId) {
    const token = canvas.tokens.get(tokenId);
    if (!token) return;
    canvas.tokens.activate({ tool: "select" });
    token.control({ releaseOthers: true });
  }

  _toggleTokenTarget(event, tokenId) {
    const token = canvas.tokens.get(tokenId);
    if (!token) return;
    token.setTarget(!token.isTargeted, { releaseOthers: !event.shiftKey });
  }

  _onDragStart(event) {
    if (!game.user.isGM) return;
    const chip = event.target.closest("[data-battlefield-token]");
    if (!chip || !event.dataTransfer) return;
    event.dataTransfer.setData("text/plain", chip.dataset.tokenId);
    event.dataTransfer.effectAllowed = "move";
  }

  _onDragOver(event) {
    if (!game.user.isGM) return;
    const slot = event.target.closest("[data-battlefield-slot]");
    if (!slot) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    slot.classList.add("drop-target");
  }

  _onDragLeave(event) {
    const slot = event.target.closest("[data-battlefield-slot]");
    slot?.classList.remove("drop-target");
  }

  async _onDrop(event) {
    if (!game.user.isGM) return;
    const slot = event.target.closest("[data-battlefield-slot]");
    if (!slot) return;
    event.preventDefault();
    slot.classList.remove("drop-target");
    const raw = event.dataTransfer?.getData("text/plain") ?? "";
    let dragData = null;
    try {
      dragData = JSON.parse(raw);
    } catch {
      dragData = null;
    }
    if (dragData?.type === "Actor" && dragData.uuid) {
      try {
        await this._addActorToField(slot.dataset.field, dragData.uuid, event);
      } catch (error) {
        notifyError(error);
      }
      return;
    }
    let tokenId = "";
    if (dragData?.type === "Token" && dragData.uuid) {
      tokenId = String(dragData.uuid).split(".").at(-1);
    } else if (raw && !raw.startsWith("{")) {
      tokenId = raw;
    }
    if (!tokenId) return;
    try {
      await placeTokensInBattlefield(this.scene, slot.dataset.field, [tokenId]);
      await this.refresh();
    } catch (error) {
      notifyError(error);
    }
  }

  async _addActorToField(field, actorUuid, event) {
    if (!game.user.isGM || !this.scene) return;
    let actor = await fromUuid(actorUuid);
    if (!actor || actor.documentName !== "Actor") return;
    if (actor.inCompendium) {
      const actorData = game.actors.fromCompendium(actor);
      actor = await Actor.implementation.create(actorData, { fromCompendium: true });
    }
    let token = this.scene.tokens.find(entry => entry.actorId === actor.id) ?? null;
    if (!token) {
      const coords = canvas.canvasCoordinatesFromClient({
        x: event.clientX,
        y: event.clientY
      });
      const tokenDocument = await actor.getTokenDocument(coords);
      [token] = await this.scene.createEmbeddedDocuments("Token", [
        tokenDocument.toObject()
      ]);
    }
    if (!token) return;
    await placeTokensInBattlefield(this.scene, field, [token.id]);
    await this.refresh();
  }

  _onPointerDown(event) {
    if (!game.user.isGM) return;
    if (event.button !== 0) return;
    const header = event.target.closest("[data-battlefield-drag]");
    if (!header || event.target.closest("button")) return;
    const rect = this.element.getBoundingClientRect();
    this.drag = {
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      pinned: Boolean(getBattlefieldState(this.scene).pinned)
    };
    this.element.classList.add("dragging");
    document.addEventListener("pointermove", this._onPointerMove);
    document.addEventListener("pointerup", this._onPointerUp, { once: true });
    event.preventDefault();
  }

  _onPointerMove(event) {
    if (!this.drag || !this.element) return;
    const left = event.clientX - this.drag.offsetX;
    const top = event.clientY - this.drag.offsetY;
    if (this.drag.pinned) {
      const rect = this.element.getBoundingClientRect();
      const margin = 40;
      const minLeft = -rect.width + margin;
      const maxLeft = window.innerWidth - margin;
      const minTop = -rect.height + margin;
      const maxTop = window.innerHeight - margin;
      this.element.style.left = `${Math.min(maxLeft, Math.max(minLeft, left))}px`;
      this.element.style.top = `${Math.min(maxTop, Math.max(minTop, top))}px`;
      return;
    }
    const margin = 8;
    const rect = this.element.getBoundingClientRect();
    const maxLeft = Math.max(margin, window.innerWidth - rect.width - margin);
    const maxTop = Math.max(margin, window.innerHeight - rect.height - margin);
    this.element.style.left = `${Math.min(maxLeft, Math.max(margin, left))}px`;
    this.element.style.top = `${Math.min(maxTop, Math.max(margin, top))}px`;
  }

  async _onPointerUp() {
    document.removeEventListener("pointermove", this._onPointerMove);
    this.element?.classList.remove("dragging");
    if (!this.drag || !this.element) return;
    const pinned = this.drag.pinned;
    this.drag = null;
    const left = Number.parseFloat(this.element.style.left) || 0;
    const top = Number.parseFloat(this.element.style.top) || 0;
    try {
      if (pinned) {
        if (!canvas?.ready) return;
        const canvasPosition = canvas.canvasCoordinatesFromClient({ x: left, y: top });
        await saveBattlefieldCanvasPosition(this.scene, canvasPosition);
      } else {
        await saveBattlefieldPosition(this.scene, { left, top });
      }
    } catch (error) {
      notifyError(error);
    }
  }
}

export const battlefieldOverlay = new BattlefieldOverlay();
