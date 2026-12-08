import { computeDerived } from "../rules/derived.mjs";
import { parameterMinimum } from "../rules/parameters.mjs";
import { getDefenseBase, getParameterDefinitions } from "../settings.mjs";

const fields = foundry.data.fields;

const skillSchema = () => new fields.SchemaField({
  id: new fields.StringField({ required: true, blank: false }),
  name: new fields.StringField({ required: true, blank: true, initial: "" }),
  level: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
  professional: new fields.BooleanField({ required: true, initial: false }),
  description: new fields.StringField({ required: true, blank: true, initial: "" })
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
  description: new fields.StringField({ required: true, blank: true, initial: "" })
});

const equipmentSchema = () => new fields.SchemaField({
  id: new fields.StringField({ required: true, blank: false }),
  name: new fields.StringField({ required: true, blank: true, initial: "" }),
  description: new fields.StringField({ required: true, blank: true, initial: "" })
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
      skills: new fields.ArrayField(skillSchema(), { required: true, initial: [] }),
      resources: new fields.SchemaField({
        health: new fields.SchemaField({
          value: new fields.NumberField({ required: true, integer: true, initial: 12 }),
          modifier: new fields.NumberField({ required: true, integer: true, initial: 0 })
        }),
        stress: new fields.SchemaField({
          value: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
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
      theme: new fields.SchemaField({
        customized: new fields.BooleanField({ required: true, initial: false }),
        font: new fields.StringField({ required: true, blank: false, initial: "default" }),
        textColor: new fields.StringField({ required: true, blank: false, initial: "#191813" }),
        backgroundColor: new fields.StringField({ required: true, blank: false, initial: "#f5efe0" })
      }),
      biography: new fields.StringField({ required: true, blank: true, initial: "" })
    };
  }

  prepareDerivedData() {
    const definitions = getParameterDefinitions();
    const values = {};
    for (const definition of definitions) {
      const raw = Number(this.parameters?.[definition.id]);
      values[definition.id] = Number.isFinite(raw) ? raw : parameterMinimum(definition);
    }

    const derived = computeDerived({
      definitions,
      parameters: values,
      defenseBase: getDefenseBase(),
      modifiers: {
        health: this.resources.health.modifier,
        stress: this.resources.stress.modifier,
        defense: this.resources.defense.modifier,
        initiative: this.resources.initiative.modifier
      }
    });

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
        })
      })
    };
  }
}
