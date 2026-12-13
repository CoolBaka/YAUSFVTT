import { CRIT_MODES, WEAPON_TYPES } from "../config.mjs";
import {
  effectSchema,
  rangeDefaultSchema,
  rangeDisabledSchema,
  rangeModifiersSchema
} from "./actors.mjs";

const fields = foundry.data.fields;

/**
 * World-level item data. The document subtype stores the YAUS item category
 * (weapon, armor, clothing, misc); the remaining fields mirror inventory data.
 */
export class ItemDataModel extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      description: new fields.StringField({ required: true, blank: true, initial: "" }),
      quantity: new fields.NumberField({ required: true, integer: true, min: 1, initial: 1 }),
      defense: new fields.NumberField({ required: true, integer: true, initial: 0 }),
      weaponType: new fields.StringField({
        required: true,
        blank: false,
        choices: WEAPON_TYPES,
        initial: "meleeAgi"
      }),
      attackBonus: new fields.NumberField({ required: true, integer: true, initial: 0 }),
      damage: new fields.StringField({ required: true, blank: true, initial: "" }),
      specialParameter: new fields.StringField({ required: true, blank: true, initial: "" }),
      specialSkill: new fields.StringField({ required: true, blank: true, initial: "" }),
      resourceId: new fields.StringField({ required: true, blank: true, initial: "" }),
      resourceCost: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
      rangeEnabled: new fields.BooleanField({ required: true, initial: false }),
      defaultRange: rangeDefaultSchema(),
      rangeModifiers: rangeModifiersSchema(),
      rangeDisabled: rangeDisabledSchema(),
      critEnabled: new fields.BooleanField({ required: true, initial: false }),
      critMode: new fields.StringField({
        required: true,
        blank: false,
        choices: CRIT_MODES,
        initial: "doubleDamage"
      }),
      critEffects: new fields.ArrayField(effectSchema(), { required: true, initial: [] }),
      critDamage: new fields.StringField({ required: true, blank: true, initial: "" }),
      effects: new fields.ArrayField(effectSchema(), { required: true, initial: [] })
    };
  }
}
