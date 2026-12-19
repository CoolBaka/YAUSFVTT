import { actorChatData } from "../helpers/chat.mjs";
import { SYSTEM_ID } from "../config.mjs";
import { effectiveTheme, hexToRgba } from "../helpers/theme.mjs";
import { actorResourceOptions, postResourceSpendMessage, spendActorResource } from "../services/resources.mjs";
import { notifyError } from "../services/actor-state.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

function themeStyle(theme) {
  const cardBorder = hexToRgba(theme.borderColor, theme.borderOpacity);
  const panelBorder = theme.panelBorders ? cardBorder : "transparent";
  return [
    `--yaus-font:${theme.fontFamily}`,
    `--yaus-ink:${theme.textColor}`,
    `--yaus-surface:${hexToRgba(theme.backgroundColor, theme.backgroundOpacity)}`,
    `--yaus-card-border:${cardBorder}`,
    `--yaus-card-border-width:${theme.borderWidth}px`,
    `--yaus-panel-border:${panelBorder}`,
    `--yaus-panel-border-width:${theme.borderWidth}px`,
    `--yaus-inventory-bg:${theme.inventoryBackground}`,
    `--yaus-inventory-header-bg:${theme.inventoryHeaderBackground}`,
    `--yaus-inventory-border:${theme.inventoryBorderColor}`,
    `--yaus-positive:${theme.positiveColor}`,
    `--yaus-negative:${theme.negativeColor}`,
    `--yaus-stress:${theme.stressColor}`
  ].join(";");
}

export class YausFateSpendingDialog extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor({ actor } = {}) {
    super();
    this.actor = actor;
  }

  static DEFAULT_OPTIONS = {
    id: "yaus-fate-spending",
    tag: "form",
    classes: ["yaus", "fate-spending-dialog"],
    position: { width: 460, height: "auto" },
    window: {
      title: "YAUS.FateSpending.Title",
      resizable: false
    },
    form: {
      handler: YausFateSpendingDialog._onSubmit,
      submitOnChange: false,
      closeOnSubmit: false
    },
    actions: {
      cancel: YausFateSpendingDialog._onCancel,
      preset: YausFateSpendingDialog._onPreset
    }
  };

  static PARTS = {
    form: {
      template: `systems/${SYSTEM_ID}/templates/dialogs/fate-spend.hbs`
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const theme = effectiveTheme(this.actor.system.theme);
    const resources = actorResourceOptions(this.actor).map(resource => ({
      ...resource,
      selected: resource.id === "fate",
      label: resource.hasMax
        ? `${resource.name} (${resource.value} / ${resource.max})`
        : `${resource.name} (${resource.value})`
    }));
    return {
      ...context,
      resources,
      themeStyle: themeStyle(theme),
      labels: {
        message: game.i18n.format("YAUS.FateSpending.Message", { actor: this.actor.name }),
        resource: game.i18n.localize("YAUS.FateSpending.Resource"),
        amount: game.i18n.localize("YAUS.FateSpending.Amount"),
        descriptionHint: game.i18n.localize("YAUS.FateSpending.DescriptionHint"),
        descriptionPlaceholder: game.i18n.localize("YAUS.FateSpending.DescriptionPlaceholder"),
        escapeDeath: game.i18n.localize("YAUS.FateSpending.EscapeDeath"),
        completeCheck: game.i18n.localize("YAUS.FateSpending.CompleteCheck"),
        confirm: game.i18n.localize("YAUS.FateSpending.Confirm"),
        cancel: game.i18n.localize("YAUS.Common.Close")
      }
    };
  }

  static _onPreset(event, target) {
    const field = this.element?.querySelector("[name='description']");
    if (!field) return;
    field.value = target.dataset.preset === "escape"
      ? game.i18n.localize("YAUS.FateSpending.EscapeDeath")
      : game.i18n.localize("YAUS.FateSpending.CompleteCheck");
    field.focus();
  }

  static async _onCancel() {
    await this.close();
  }

  static async _onSubmit(event, form, formData) {
    const data = formData.object;
    try {
      const resourceId = String(data.resourceId ?? "fate");
      const amount = Math.max(1, Math.trunc(Number(data.amount) || 1));
      const description = String(data.description ?? "").trim();
      const chatData = actorChatData(this.actor);
      const spent = await spendActorResource(this.actor, resourceId, amount);
      await postResourceSpendMessage(this.actor, spent.name, spent.amount, description, chatData);
      await this.close();
    } catch (error) {
      notifyError(error);
    }
  }
}
