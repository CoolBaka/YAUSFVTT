const FRIENDLY_ATTRIBUTES = Object.freeze({
  "resources.health": "YAUS.BarBrawl.AttributeHP",
  "resources.stress": "YAUS.BarBrawl.AttributeStress",
  "resources.fate": "YAUS.BarBrawl.AttributeFate"
});

function resourceLabel(resource, index) {
  const fallback = game.i18n.format("YAUS.BarBrawl.ResourceIndex", { index: index + 1 });
  return resource?.name ? `${fallback} — ${resource.name}` : fallback;
}

/** Friendly label for a known token attribute, otherwise the original label. */
export function friendlyAttributeLabel(value, fallback) {
  const key = FRIENDLY_ATTRIBUTES[value];
  return key ? `${game.i18n.localize(key)} (${value})` : fallback;
}

/** Attribute choices for every custom resource on an actor. */
export function customResourceAttributeChoices(resources = []) {
  const barGroup = game.i18n.localize("TOKEN.BarAttributes");
  const valueGroup = game.i18n.localize("TOKEN.BarValues");
  return Array.from(resources ?? []).flatMap((resource, index) => {
    const label = resourceLabel(resource, index);
    return [
      {
        group: barGroup,
        value: `customResources.${index}`,
        label
      },
      {
        group: valueGroup,
        value: `customResources.${index}.value`,
        label: `${label} (${game.i18n.localize("YAUS.BarBrawl.ValueOnly")})`
      }
    ];
  });
}

/** Add custom resource paths and friendly labels to a token config context. */
export function appendCustomResourceAttributes(context, actor) {
  if (!context?.barAttributes || !actor) return context;
  for (const choice of context.barAttributes) {
    choice.label = friendlyAttributeLabel(choice.value, choice.label);
  }
  for (const choice of customResourceAttributeChoices(actor.system?.customResources ?? [])) {
    if (!context.barAttributes.some(existing => existing.value === choice.value)) {
      context.barAttributes.push(choice);
    }
  }
  return context;
}
