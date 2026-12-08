import { SYSTEM_ID } from "../config.mjs";

async function inputDialog({ title, template, context, width = 480 }) {
  const content = await foundry.applications.handlebars.renderTemplate(
    `systems/${SYSTEM_ID}/templates/dialogs/${template}`,
    context
  );
  return foundry.applications.api.DialogV2.input({
    window: { title },
    position: { width },
    content,
    ok: { label: game.i18n.localize("YAUS.Common.Save") }
  });
}

function checked(value) {
  return value === true || value === "true" || value === "on" || value === 1;
}

export async function openParameterDialog(definition = null) {
  const isAdditional = !definition || definition.kind === "additional";
  const raw = await inputDialog({
    title: game.i18n.localize(definition ? "YAUS.ParameterDialog.EditTitle" : "YAUS.ParameterDialog.AddTitle"),
    template: "parameter-edit.hbs",
    context: {
      isNew: !definition,
      isBase: definition?.kind === "base",
      id: definition?.id ?? "",
      label: definition?.label ?? "",
      abbreviation: definition?.abbreviation ?? "",
      max: definition?.max ?? 6,
      excludeFromNpc: Boolean(definition?.excludeFromNpc),
      showMax: isAdditional,
      labels: {
        label: game.i18n.localize("YAUS.ParameterDialog.Label"),
        abbreviation: game.i18n.localize("YAUS.ParameterDialog.Abbreviation"),
        max: game.i18n.localize("YAUS.ParameterDialog.Max"),
        maxHint: game.i18n.localize("YAUS.ParameterDialog.MaxHint"),
        excludeFromNpc: game.i18n.localize("YAUS.ParameterDialog.ExcludeFromNpc"),
        baseHint: game.i18n.localize("YAUS.ParameterDialog.BaseHint")
      }
    }
  });
  if (!raw) return null;
  return {
    label: String(raw.label ?? "").trim(),
    abbreviation: String(raw.abbreviation ?? "").trim(),
    max: Number(raw.max ?? 6),
    excludeFromNpc: checked(raw.excludeFromNpc)
  };
}

export async function openSkillDialog(skill = null, { allowProfessional = true } = {}) {
  const raw = await inputDialog({
    title: game.i18n.localize(skill ? "YAUS.SkillDialog.EditTitle" : "YAUS.SkillDialog.AddTitle"),
    template: "skill-edit.hbs",
    context: {
      isNew: !skill,
      name: skill?.name ?? "",
      level: skill?.level ?? 0,
      professional: Boolean(skill?.professional),
      description: skill?.description ?? "",
      allowProfessional,
      labels: {
        name: game.i18n.localize("YAUS.SkillDialog.Name"),
        level: game.i18n.localize("YAUS.SkillDialog.Level"),
        levelHint: game.i18n.localize("YAUS.SkillDialog.LevelHint"),
        professional: game.i18n.localize("YAUS.SkillDialog.Professional"),
        professionalHint: game.i18n.localize("YAUS.SkillDialog.ProfessionalHint"),
        description: game.i18n.localize("YAUS.SkillDialog.Description")
      }
    },
    width: 520
  });
  if (!raw) return null;
  return {
    name: String(raw.name ?? "").trim(),
    professional: allowProfessional && checked(raw.professional),
    description: String(raw.description ?? "")
  };
}

export async function openFeatureDialog(feature = null) {
  const raw = await inputDialog({
    title: game.i18n.localize(feature ? "YAUS.FeatureDialog.EditTitle" : "YAUS.FeatureDialog.AddTitle"),
    template: "feature-edit.hbs",
    context: {
      isNew: !feature,
      name: feature?.name ?? "",
      kind: feature?.kind ?? "positive",
      description: feature?.description ?? "",
      kinds: [
        { id: "positive", label: game.i18n.localize("YAUS.FeatureKind.positive"), selected: (feature?.kind ?? "positive") === "positive" },
        { id: "negative", label: game.i18n.localize("YAUS.FeatureKind.negative"), selected: feature?.kind === "negative" },
        { id: "temporary", label: game.i18n.localize("YAUS.FeatureKind.temporary"), selected: feature?.kind === "temporary" }
      ],
      labels: {
        name: game.i18n.localize("YAUS.FeatureDialog.Name"),
        kind: game.i18n.localize("YAUS.FeatureDialog.Kind"),
        description: game.i18n.localize("YAUS.FeatureDialog.Description")
      }
    },
    width: 520
  });
  if (!raw) return null;
  return {
    name: String(raw.name ?? "").trim(),
    kind: String(raw.kind ?? "positive"),
    description: String(raw.description ?? "")
  };
}

export async function openEquipmentDialog(entry = null) {
  const raw = await inputDialog({
    title: game.i18n.localize(entry ? "YAUS.EquipmentDialog.EditTitle" : "YAUS.EquipmentDialog.AddTitle"),
    template: "equipment-edit.hbs",
    context: {
      isNew: !entry,
      name: entry?.name ?? "",
      description: entry?.description ?? "",
      labels: {
        name: game.i18n.localize("YAUS.EquipmentDialog.Name"),
        description: game.i18n.localize("YAUS.EquipmentDialog.Description")
      }
    },
    width: 520
  });
  if (!raw) return null;
  return {
    name: String(raw.name ?? "").trim(),
    description: String(raw.description ?? "")
  };
}

export async function confirmDelete(title, message) {
  return foundry.applications.api.DialogV2.confirm({
    window: { title },
    content: `<p>${foundry.utils.escapeHTML(message)}</p>`
  });
}
