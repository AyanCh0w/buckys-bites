import { componentNutrition } from "./component-nutrition";
import {
  foodAmount,
  nutritionAmount,
  nutritionFields,
  resolveFoodNutrition,
} from "./nutrition-values";
import { menuSizeFactor, servingMeasure, servingRatio } from "./serving-size";
import type { Component, Food, NutritionField, Offering } from "./types";

const builders = new Set([
  "acai-bowl",
  "poke-bowl",
  "deli-sandwich",
  "salad-bar",
  "parrilla-builder",
  "byo-pasta-full",
]);

// Keep this calculation in sync with 20261126110000_menu_nutrition_scaling.sql.
export function menuNutrition(
  original: Food,
  offering: Offering | undefined,
  components: Component[],
  size: string | undefined,
  choices: string[],
): Food {
  const food = resolveFoodNutrition(original);
  const groups = offering?.modifier_groups ?? [];
  const builder = builders.has(
    offering?.source_occurrence_key?.split(":").at(-1) ?? "",
  );
  const options = groups.flatMap((group) =>
    group.options.map((option) => ({ group, option })),
  );
  const selected = options.filter(({ option }) => choices.includes(option.key));
  const removed = options.filter(
    ({ option }) => option.default && !choices.includes(option.key),
  );
  const selectedSize = offering?.serving_options?.find(
    (option) => option.label === size,
  );
  const sizeFactor = menuSizeFactor(food, offering, selectedSize);
  const unsupportedSize = size != null && sizeFactor == null;
  const addsOrChanges = selected.some(({ option }) => !option.default);
  const replacesDrink =
    groups.every(
      (group) =>
        group.name === "Fountain choices" || group.name === "Drink add-ons",
    ) &&
    selected.filter(({ group }) => group.name === "Fountain choices").length ===
      1;
  if (
    !builder &&
    !replacesDrink &&
    !removed.length &&
    !unsupportedSize &&
    !addsOrChanges &&
    (sizeFactor == null || sizeFactor === 1)
  )
    return food;

  const includeBase = !builder && !replacesDrink;
  // Milk choices do not specify how much of the original milk to replace.
  // Keep the scaled standard recipe as an explicit partial estimate.
  const unmodeledSubstitution =
    includeBase &&
    selected.some(
      ({ group, option }) =>
        group.name === "Milk alternatives" && !option.default,
    );
  const servings = [
    ...selected
      .filter(
        ({ group, option }) =>
          (!includeBase || !option.default) &&
          !(includeBase && group.name === "Milk alternatives"),
      )
      .map((entry) => ({ ...entry, sign: 1 })),
    ...(includeBase ? removed.map((entry) => ({ ...entry, sign: -1 })) : []),
  ]
    .filter(({ option }) => option.key !== "component:trattoria:no-sauce")
    .map(({ group, option, sign }) => {
      const component = components.find(
        (entry) => entry.id === option.component_id,
      );
      const facts = component
        ? componentNutrition(component, group, components)
        : null;
      const serving = facts?.servingSize;
      const reference = serving
        ? `${serving.value} ${serving.unit}`
        : component?.estimated_nutrition?.serving;
      const factor =
        group.name === "Fountain choices"
          ? (servingRatio(size, reference) ?? sizeFactor ?? 1)
          : sign < 0
            ? (sizeFactor ?? 1)
            : 1;
      return { facts, factor: factor * sign };
    });
  const facts: Food["published_nutrition"] = {};
  const incomplete: NutritionField[] = [];
  const totals: Partial<Food> = {};
  for (const [field, key, unit, label] of nutritionFields) {
    const values = servings.map(({ facts, factor }) => {
      const value = nutritionAmount(facts, key, unit);
      return value == null ? null : value * factor;
    });
    if (includeBase) {
      const base = foodAmount(food, field, key, unit);
      values.unshift(base == null ? null : base * (sizeFactor ?? 1));
    }
    const known = values.filter((value) => value != null);
    const total =
      known.length || (builder && !values.length)
        ? Number(
            Math.max(
              0,
              known.reduce((sum, value) => sum + value, 0),
            ).toFixed(4),
          )
        : null;
    totals[field] = total;
    if (
      unsupportedSize ||
      unmodeledSubstitution ||
      known.length < values.length ||
      (includeBase && food.incomplete_nutrients?.includes(field))
    )
      incomplete.push(field);
    if (total != null) facts[key] = { value: String(total), unit, label };
  }
  const serving = size ?? food.serving_description;
  const volume = servingMeasure(serving);
  return {
    ...food,
    ...totals,
    estimated_nutrition: {
      nutrients: facts,
      ...(serving && { serving }),
      ...(volume?.unit === "fl oz" && { reference_fl_oz: volume.amount }),
      note: "Estimated from the reference serving and selected ingredients.",
      sources: food.estimated_nutrition?.sources ?? [],
    },
    serving_description: serving,
    published_nutrition: facts,
    incomplete_nutrients: incomplete,
    nutrition_source: Object.keys(facts).length ? "estimated" : "unavailable",
  };
}

export function menuNutritionNote(food: Food) {
  if (food.nutrition_source === "unavailable")
    return "Nutrition facts are unavailable for this selection.";
  if (food.incomplete_nutrients?.length)
    return "Estimated from available nutrition. Some ingredient or portion changes are not included.";
  if (food.nutrition_source === "estimated") return "Estimated nutrition.";
}
