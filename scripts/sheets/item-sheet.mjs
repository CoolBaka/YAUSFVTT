import { SYSTEM_ID } from "../config.mjs";
import { getDefaultSkills } from "../settings.mjs";
import { notifyError } from "../services/actor-state.mjs";
import { openItemDialog } from "../apps/form-dialogs.mjs";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ItemSheetV2 } = foundry.applications.sheets;

/**
 * World Item sheets are thin launchers for the same item editor used by the
 * character inventory. Closing the temporary sheet avoids maintaining a second
 * item form.
 */
export class YausItemSheet extends HandlebarsApplicationMixin(ItemSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["yaus", "item-sheet"],
    position: { width: 420, height: 220 },
    window: { title: "YAUS.ItemSheet.Title" }
  };

  static PARTS = {
    form: {
      template: `systems/${SYSTEM_ID}/templates/apps/item-sheet.hbs`
    }
  };

  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    const item = this.item;
    const data = {
      ...item.system.toObject(),
      name: item.name,
      img: item.img,
      type: item.type
    };
    queueMicrotask(async () => {
      await this.close({ animate: false });
      try {
        const result = await openItemDialog(data, {
          skills: getDefaultSkills(),
          resources: []
        });
        if (!result) return;
        const { name, img, type, ...system } = result;
        await item.update({ name, img, type, system });
      } catch (error) {
        notifyError(error);
      }
    });
  }
}
