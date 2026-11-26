import { ingredientNutrition } from "./menu";
import { nutritionAmount, nutritionFields } from "./nutrition-values";
import { servingRatio } from "./serving-size";
import type { Component, ModifierGroup, NutritionFacts } from "./types";

function servingLabel(component: Component) {
  const serving = ingredientNutrition(component)?.servingSize;
  return serving ? `${serving.value} ${serving.unit}` : undefined;
}

/** Use a published portion, or estimate the portion from peers in the same group. */
export function componentNutrition(
  component: Component,
  group?: ModifierGroup,
  components: Component[] = [],
) {
  const published = ingredientNutrition(component);
  const estimate = component.estimated_nutrition;
  if (!estimate) return published;
  const portion = servingLabel(component);
  const ratios = (group?.options ?? [])
    .flatMap((option) => {
      const peer = components.find((entry) => entry.id === option.component_id);
      const ratio = peer && servingRatio(servingLabel(peer), estimate.serving);
      return ratio != null ? [ratio] : [];
    })
    .sort((a, b) => a - b);
  const middle = Math.floor(ratios.length / 2);
  const peerRatio = ratios.length
    ? (ratios[middle] + ratios[Math.floor((ratios.length - 1) / 2)]) / 2
    : null;
  const factor =
    servingRatio(portion, estimate.serving) ??
    (published ? null : (peerRatio ?? 1));
  const facts: NutritionFacts = { ...published } as NutritionFacts;
  for (const [, key, unit, label] of nutritionFields) {
    if (nutritionAmount(published, key, unit) != null) continue;
    const value = nutritionAmount(estimate.nutrients, key, unit);
    if (value != null && factor != null)
      facts[key] = { value: String(value * factor), unit, label };
  }
  return Object.keys(facts).length ? facts : null;
}
