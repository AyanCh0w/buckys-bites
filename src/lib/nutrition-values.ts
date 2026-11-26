import type { Food, NutritionFacts } from "./types";
import type { PublishedNutrition } from "./nutrition-display";

export const nutritionFields = [
  ["calories_kcal", "calories", "", "Calories"],
  ["protein_g", "proteinContent", "g", "Protein"],
  ["carbohydrate_g", "carbohydrateContent", "g", "Total Carbohydrate"],
  ["total_fat_g", "fatContent", "g", "Total Fat"],
  ["fiber_g", "fiberContent", "g", "Dietary Fiber"],
  ["sugar_g", "sugarContent", "g", "Sugars"],
  ["sodium_mg", "sodiumContent", "mg", "Sodium"],
  ["saturated_fat_g", "saturatedFatContent", "g", "Saturated Fat"],
  ["trans_fat_g", "transFatContent", "g", "Trans Fat"],
  ["cholesterol_mg", "cholesterolContent", "mg", "Cholesterol"],
] as const;

export function nutritionAmount(
  facts: PublishedNutrition | null | undefined,
  key: string,
  unit: string,
) {
  const fact = facts?.[key];
  if (!fact || fact.unit !== unit) return null;
  const match = String(fact.value)
    .trim()
    .match(/^(<\s*)?(\d+(?:\.\d+)?)\s*(?:kcal|cal|mg|g)?$/i);
  if (!match) return null;
  // A bounded label is an estimate at the midpoint, not a missing nutrient.
  const amount = Number(match[2]) / (match[1] ? 2 : 1);
  return Number.isFinite(amount) ? amount : null;
}

export function foodAmount(
  food: Food,
  field: (typeof nutritionFields)[number][0],
  key: string,
  unit: string,
) {
  const value = food[field];
  return value != null && Number.isFinite(value) && value >= 0
    ? value
    : (nutritionAmount(food.published_nutrition, key, unit) ??
        nutritionAmount(food.estimated_nutrition?.nutrients, key, unit));
}

/** Hydrate totals from retained facts without overwriting the publisher's labels. */
export function resolveFoodNutrition(food: Food): Food {
  const values: Partial<Food> = {};
  const estimates: NutritionFacts = {};
  for (const [field, key, unit, label] of nutritionFields) {
    const value = foodAmount(food, field, key, unit);
    if (value == null || value === food[field]) continue;
    values[field] = value;
    if (/^\s*</.test(food.published_nutrition[key]?.value ?? ""))
      estimates[key] = { value: String(value), unit, label };
  }
  if (!Object.keys(values).length) return food;
  return {
    ...food,
    ...values,
    ...(Object.keys(estimates).length && {
      nutrition_source: "estimated",
      estimated_nutrition: {
        note: "Values reported as less than a limit use half that limit for estimated totals.",
        sources: [],
        ...food.estimated_nutrition,
        nutrients: { ...food.estimated_nutrition?.nutrients, ...estimates },
      },
    }),
  };
}
