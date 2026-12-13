import {
  CRIT_MODES,
  ITEM_TYPES,
  MAX_BORDER_WIDTH,
  RANGE_BANDS,
  RESOURCE_MAX_MODES,
  RESOURCE_TYPES,
  WEAPON_TYPES
} from "../config.mjs";
import { computeDerived } from "../rules/derived.mjs";
import {
  collectEffectTotals,
  collectSkillEffectTotals,
  combineStatModifiers,
  EFFECT_ATTACK_TYPES,
  EFFECT_CATEGORIES,
  EFFECT_SKILL_MODES
} from "../rules/effects.mjs";
import { parameterMinimum } from "../rules/parameters.mjs";
import {
  TIME_REPLENISH_MODES,
  TIME_REPLENISH_UNITS
} from "../helpers/time-replenish.mjs";
import { ACTOR_SKILLS_DISPLAY_MODES, getDefaultSkills, getDefenseBase, getParameterDefinitions } from "../settings.mjs";
import { dodgingDefenseBonus } from "../rules/default-skills.mjs";

const fields = foundry.data.fields;

export const effectSchema = () => new fields.SchemaField({
  category: new fields.StringField({
    required: true,
    blank: false,
    choices: EFFECT_CATEGORIES,
    initial: "stat"
  }),
  target: new fields.StringField({
    required: true,
    blank: false,
    initial: "stat.healthMax"
  }),
  value: new fields.NumberField({ required: true, integer: true, initial: 0 }),
  perLevel: new fields.BooleanField({ required: true, initial: false }),
  attackType: new fields.StringField({
    required: true,
    blank: false,
    choices: EFFECT_ATTACK_TYPES,
    initial: "any"
  }),
  mode: new fields.StringField({
    required: true,
    blank: false,
    choices: EFFECT_SKILL_MODES,
    initial: "changeLevel"
  })
});

const skillSchema = () => new fields.SchemaField({
  id: new fields.StringField({ required: true, blank: false }),
  name: new fields.StringField({ required: true, blank: true, initial: "" }),
  level: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
  professional: new fields.BooleanField({ required: true, initial: false }),
  default: new fields.BooleanField({ required: true, initial: false }),
  description: new fields.StringField({ required: true, blank: true, initial: "" }),
  effects: new fields.ArrayField(effectSchema(), { required: true, initial: [] })
});

const featureSchema = () => new fields.SchemaField({
  id: new fields.StringField({ required: true, blank: false }),
  name: new fields.StringField({ required: true, blank: true, initial: "" }),
  kind: new fields.StringField({
    required: true,
    blank: false,
    choices: ["positive", "negative", "temporary"],
    initial: "positive"
  }),
  description: new fields.StringField({ required: true, blank: true, initial: "" }),
  icon: new fields.StringField({ required: true, blank: true, initial: "" }),
  addedOn: new fields.StringField({ required: true, blank: true, initial: "" }),
  removedOn: new fields.StringField({ required: true, blank: true, initial: "" }),
  effects: new fields.ArrayField(effectSchema(), { required: true, initial: [] })
});

const timeReplenishSchema = () => new fields.SchemaField({
  enabled: new fields.BooleanField({ required: true, initial: false }),
  mode: new fields.StringField({
    required: true,
    blank: false,
    choices: TIME_REPLENISH_MODES,
    initial: "add"
  }),
  interval: new fields.NumberField({
    required: true,
    integer: true,
    min: 1,
    initial: 1
  }),
  unit: new fields.StringField({
    required: true,
    blank: false,
    choices: TIME_REPLENISH_UNITS,
    initial: "days"
  }),
  anchorDay: new fields.NumberField({
    required: false,
    nullable: true,
    integer: true,
    initial: null
  }),
  anchorPhase: new fields.NumberField({
    required: false,
    nullable: true,
    integer: true,
    min: 0,
    initial: null
  }),
  processedDay: new fields.NumberField({
    required: false,
    nullable: true,
    integer: true,
    initial: null
  }),
  processedPhase: new fields.NumberField({
    required: false,
    nullable: true,
    integer: true,
    min: 0,
    initial: null
  }),
  lastGainDay: new fields.NumberField({
    required: false,
    nullable: true,
    integer: true,
    initial: null
  }),
  lastGainPhase: new fields.NumberField({
    required: false,
    nullable: true,
    integer: true,
    min: 0,
    initial: null
  }),
  lastGainBefore: new fields.NumberField({
    required: false,
    nullable: true,
    integer: true,
    min: 0,
    initial: null
  }),
  lastGainAfter: new fields.NumberField({
    required: false,
    nullable: true,
    integer: true,
    min: 0,
    initial: null
  }),
  lastReplenish: new fields.ObjectField({
    required: false,
    nullable: true,
    initial: null
  })
});

const resourceSchema = () => new fields.SchemaField({
  id: new fields.StringField({ required: true, blank: false }),
  name: new fields.StringField({ required: true, blank: true, initial: "" }),
  description: new fields.StringField({ required: true, blank: true, initial: "" }),
  type: new fields.StringField({
    required: true,
    blank: false,
    choices: RESOURCE_TYPES,
    initial: "ordinary"
  }),
  value: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
  max: new fields.NumberField({
    required: false,
    nullable: true,
    integer: true,
    min: 0,
    initial: null
  }),
  maxMode: new fields.StringField({
    required: true,
    blank: false,
    choices: RESOURCE_MAX_MODES,
    initial: "fixed"
  }),
  maxSource: new fields.StringField({ required: true, blank: true, initial: "" }),
  linkedItemId: new fields.StringField({ required: true, blank: true, initial: "" }),
  timeReplenish: timeReplenishSchema()
});

export const rangeModifiersSchema = () => new fields.SchemaField(
  Object.fromEntries(RANGE_BANDS.map(band => [
    band.id,
    new fields.NumberField({ required: true, integer: true, initial: 0 })
  ]))
);

export const rangeDefaultSchema = () => new fields.StringField({
  required: true,
  blank: false,
  choices: RANGE_BANDS.map(band => band.id),
  initial: "normal"
});

export const rangeDisabledSchema = () => new fields.SchemaField(
  Object.fromEntries(RANGE_BANDS.map(band => [
    band.id,
    new fields.BooleanField({ required: true, initial: false })
  ]))
);

const equipmentSchema = () => new fields.SchemaField({
  id: new fields.StringField({ required: true, blank: false }),
  name: new fields.StringField({ required: true, blank: true, initial: "" }),
  description: new fields.StringField({ required: true, blank: true, initial: "" }),
  type: new fields.StringField({
    required: true,
    blank: false,
    choices: ITEM_TYPES,
    initial: "misc"
  }),
  quantity: new fields.NumberField({ required: true, integer: true, min: 0, initial: 1 }),
  img: new fields.StringField({ required: true, blank: true, initial: "" }),
  equipped: new fields.BooleanField({ required: true, initial: false }),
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
});

const customAttackSchema = () => new fields.SchemaField({
  id: new fields.StringField({ required: true, blank: false }),
  name: new fields.StringField({ required: true, blank: true, initial: "" }),
  description: new fields.StringField({ required: true, blank: true, initial: "" }),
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
  baseAttack: new fields.BooleanField({ required: true, initial: false })
});

/**
 * Shared actor data for characters and NPCs.
 * Parameter keys are dynamic and therefore resolved through global definitions.
 */
export class BaseActorDataModel extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      parameters: new fields.TypedObjectField(
        new fields.NumberField({ required: true, integer: true, min: 0, nullable: false }),
        {
          required: true,
          initial: { str: 1, agi: 1, will: 1, mind: 1 }
        }
      ),
      playerName: new fields.StringField({ required: true, blank: true, initial: "" }),
      skillsDisplay: new fields.StringField({
        required: true,
        blank: false,
        choices: ACTOR_SKILLS_DISPLAY_MODES,
        initial: "global"
      }),
      dodging: new fields.BooleanField({ required: true, initial: false }),
      skills: new fields.ArrayField(skillSchema(), { required: true, initial: [] }),
      customResources: new fields.ArrayField(resourceSchema(), { required: true, initial: [] }),
      resources: new fields.SchemaField({
        health: new fields.SchemaField({
          value: new fields.NumberField({ required: true, integer: true, initial: 12 }),
          max: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
          modifier: new fields.NumberField({ required: true, integer: true, initial: 0 })
        }),
        stress: new fields.SchemaField({
          value: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
          max: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
          modifier: new fields.NumberField({ required: true, integer: true, initial: 0 })
        }),
        defense: new fields.SchemaField({
          modifier: new fields.NumberField({ required: true, integer: true, initial: 0 })
        }),
        initiative: new fields.SchemaField({
          modifier: new fields.NumberField({ required: true, integer: true, initial: 0 })
        }),
        fate: new fields.SchemaField({
          value: new fields.NumberField({ required: true, integer: true, min: 0, initial: 3 }),
          max: new fields.NumberField({ required: true, integer: true, min: 0, initial: 3 })
        })
      }),
      experience: new fields.NumberField({
        required: true,
        integer: true,
        min: 0,
        initial: 0
      }),
      creation: new fields.SchemaField({
        phase: new fields.StringField({
          required: true,
          blank: false,
          choices: ["creation", "advancement"],
          initial: "creation"
        }),
        parameterPoints: new fields.NumberField({
          required: true,
          integer: true,
          min: 0,
          initial: 12
        }),
        skillPoints: new fields.NumberField({
          required: true,
          integer: true,
          min: 0,
          initial: 24
        }),
        confirmation: new fields.ObjectField({
          required: false,
          nullable: true,
          initial: null
        })
      }),
      features: new fields.ArrayField(featureSchema(), { required: true, initial: [] }),
      equipment: new fields.ArrayField(equipmentSchema(), { required: true, initial: [] }),
      attacks: new fields.ArrayField(customAttackSchema(), { required: true, initial: [] }),
      equippedOrder: new fields.ArrayField(
        new fields.StringField({ required: true, blank: false }),
        { required: true, initial: [] }
      ),
      theme: new fields.SchemaField({
        customized: new fields.BooleanField({ required: true, initial: false }),
        preset: new fields.StringField({ required: true, blank: false, initial: "custom" }),
        font: new fields.StringField({ required: true, blank: false, initial: "default" }),
        textColor: new fields.StringField({ required: true, blank: false, initial: "#191813" }),
        backgroundColor: new fields.StringField({ required: true, blank: false, initial: "#f5efe0" }),
        backgroundOpacity: new fields.NumberField({
          required: true,
          integer: true,
          min: 0,
          max: 100,
          initial: 100
        }),
        nameFieldBackground: new fields.StringField({ required: true, blank: false, initial: "#2a231b" }),
        borderColor: new fields.StringField({ required: true, blank: false, initial: "#8b3434" }),
        borderWidth: new fields.NumberField({
          required: true,
          integer: true,
          min: 0,
          max: MAX_BORDER_WIDTH,
          initial: 1
        }),
        borderOpacity: new fields.NumberField({
          required: true,
          integer: true,
          min: 0,
          max: 100,
          initial: 100
        }),
        panelBorders: new fields.BooleanField({ required: true, initial: true }),
        inventoryBackground: new fields.StringField({ required: true, blank: false, initial: "#fffdf7" }),
        inventoryHeaderBackground: new fields.StringField({ required: true, blank: false, initial: "#f3ead9" }),
        inventoryBorderColor: new fields.StringField({ required: true, blank: false, initial: "#c9bda8" }),
        positiveColor: new fields.StringField({ required: true, blank: false, initial: "#2f6a45" }),
        negativeColor: new fields.StringField({ required: true, blank: false, initial: "#8f2727" }),
        stressColor: new fields.StringField({ required: true, blank: false, initial: "#3f6fae" }),
        featureIconColor: new fields.StringField({ required: true, blank: false, initial: "#e7c873" }),
        featureIconOpacity: new fields.NumberField({
          required: true,
          integer: true,
          min: 0,
          max: 100,
          initial: 80
        })
      }),
      biography: new fields.StringField({ required: true, blank: true, initial: "" })
    };
  }

  prepareDerivedData() {
    const definitions = getParameterDefinitions();
    const effectTotals = collectEffectTotals({
      skills: this.skills ?? [],
      features: this.features ?? [],
      equipment: this.equipment ?? []
    });
    const skillEffectTotals = collectSkillEffectTotals({
      skills: this.skills ?? [],
      features: this.features ?? [],
      equipment: this.equipment ?? []
    });
    const values = {};
    for (const definition of definitions) {
      const raw = Number(this.parameters?.[definition.id]);
      const base = Number.isFinite(raw) ? raw : parameterMinimum(definition);
      values[definition.id] = Math.max(0, base + Number(effectTotals.parameters[definition.id] ?? 0));
    }

    const manualModifiers = {
      health: Number(this.resources.health.modifier ?? 0) || 0,
      stress: Number(this.resources.stress.modifier ?? 0) || 0,
      defense: Number(this.resources.defense.modifier ?? 0) || 0,
      initiative: Number(this.resources.initiative.modifier ?? 0) || 0
    };
    const derived = computeDerived({
      definitions,
      parameters: values,
      defenseBase: getDefenseBase(),
      modifiers: combineStatModifiers({
        stats: effectTotals.stats,
        manual: manualModifiers
      })
    });

    derived.healthMax = Math.max(0, derived.healthMax);
    derived.stressMax = Math.max(0, derived.stressMax);
    derived.defense = Math.max(0, derived.defense);
    derived.defense += dodgingDefenseBonus(
      this.dodging,
      this.skills,
      getDefaultSkills(),
      skillEffectTotals
    );
    derived.defense = Math.max(0, derived.defense);
    derived.fateMax = Math.max(
      0,
      Number(this.resources.fate.max ?? 0) + Number(effectTotals.variables.fateMax ?? 0)
    );

    Object.defineProperty(this, "parameterValues", {
      value: values,
      writable: true,
      configurable: true,
      enumerable: false
    });
    Object.defineProperty(this, "derived", {
      value: derived,
      writable: true,
      configurable: true,
      enumerable: false
    });

    this.resources.health.max = derived.healthMax;
    this.resources.stress.max = derived.stressMax;
    this.resources.defense.total = derived.defense;
    this.resources.initiative.total = derived.initiative;
  }
}

export class CharacterDataModel extends BaseActorDataModel {}

export class NpcDataModel extends BaseActorDataModel {
  static defineSchema() {
    return {
      ...super.defineSchema(),
      npc: new fields.SchemaField({
        randomPreset: new fields.StringField({
          required: true,
          blank: false,
          choices: ["weak", "normal", "strong"],
          initial: "normal"
        }),
        randomConfirmed: new fields.BooleanField({ required: true, initial: false }),
        boss: new fields.BooleanField({ required: true, initial: false })
      })
    };
  }
}
