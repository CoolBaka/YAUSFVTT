import { isNpcActorType, isYausActorType, SYSTEM_ID } from "../config.mjs";
import { actorTypeChangeUpdate } from "../helpers/actor-type.mjs";
import { getBaseNpcAttack } from "../settings.mjs";
import { updatedBaseNpcAttacks } from "../services/npc-attacks.mjs";

const { DocumentSheetConfig } = foundry.applications.apps;

/**
 * The vanilla sheet configuration dialog with a YAUS actor sub-type selector.
 */
export class YausActorSheetConfig extends DocumentSheetConfig {
  static DEFAULT_OPTIONS = {
    form: { handler: YausActorSheetConfig.onSubmitForm }
  };

  static PARTS = {
    form: {
      classes: ["standard-form"],
      template: `systems/${SYSTEM_ID}/templates/apps/actor-sheet-config.hbs`
    },
    footer: {
      template: "templates/generic/form-footer.hbs"
    }
  };

  /** @override */
  async _prepareFormContext(context, options) {
    await super._prepareFormContext(context, options);
    if (this.document?.documentName !== "Actor" || !isYausActorType(this.document.type)) {
      return;
    }
    context.actorType = {
      field: new foundry.data.fields.StringField({
        label: "YAUS.SheetConfig.ActorType.Label",
        hint: "YAUS.SheetConfig.ActorType.Hint",
        choices: {
          character: "YAUS.SheetConfig.ActorType.character",
          npc: "YAUS.SheetConfig.ActorType.npc",
          unnamedNpc: "YAUS.SheetConfig.ActorType.unnamedNpc"
        }
      }),
      name: "actorType",
      value: this.document.type,
      disabled: !game.user.isGM
    };
  }

  static async onSubmitForm(event, form, formData) {
    const nextType = String(formData.object.actorType ?? this.document.type);
    const handler = foundry.applications.apps.DocumentSheetConfig.DEFAULT_OPTIONS.form.handler;
    await handler.call(this, event, form, formData);

    if (!game.user.isGM || !isYausActorType(nextType) || nextType === this.document.type) {
      return;
    }
    const update = actorTypeChangeUpdate(this.document, nextType);
    if (!update) return;
    if (isNpcActorType(nextType)) {
      const attacks = updatedBaseNpcAttacks(
        update.system.attacks ?? [],
        getBaseNpcAttack()
      );
      if (attacks) update.system.attacks = attacks;
    }
    const replace = globalThis.foundry?.utils?._replace ?? globalThis._replace;
    if (typeof replace !== "function") {
      ui.notifications.error(game.i18n.localize("YAUS.SheetConfig.ActorType.Failed"));
      return;
    }
    try {
      await this.document.update({
        type: update.type,
        system: replace(update.system),
        "prototypeToken.actorLink": update.prototypeToken.actorLink
      });
    } catch (error) {
      console.error("YAUS | Failed to change actor type", error);
      ui.notifications.error(game.i18n.localize("YAUS.SheetConfig.ActorType.Failed"));
    }
  }
}
