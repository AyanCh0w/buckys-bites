import { resolveFoodNutrition } from "./nutrition-values";
import { menuNutrition } from "./menu-nutrition";
import { savedChoiceKeys } from "./menu-options";
import type { Catalog, Food, FoodLog } from "./types";

/** Reuse an audited estimate only for the exact publication it was attached to. */
export function catalogFoodNutrition(food: Food, foods: Food[]): Food {
  const reference =
    food.content_hash && !food.estimated_nutrition
      ? foods.find(
          (candidate) =>
            candidate.food_item_id === food.food_item_id &&
            candidate.estimated_nutrition &&
            candidate.content_hash?.startsWith(
              `catalog-estimate:${food.content_hash}:`,
            ),
        )
      : undefined;
  return resolveFoodNutrition(
    reference
      ? { ...reference, id: food.id, content_hash: food.content_hash }
      : food,
  );
}

export function withCatalogNutrition(catalog: Catalog): Catalog {
  return {
    ...catalog,
    foods: catalog.foods.map((food) =>
      catalogFoodNutrition(food, catalog.foods),
    ),
  };
}

/** Recover old configured logs only while their original recipe/options exist. */
export function loggedFoodNutrition(log: FoodLog, catalog: Catalog): Food {
  const saved = log.menu_selection;
  const originalId = log.food.content_hash?.match(
    /^logged-configuration:([0-9a-f-]{36}):/,
  )?.[1];
  const offering =
    saved &&
    catalog.offerings.find(
      (entry) =>
        entry.id === saved.offering_id && entry.food_version_id === originalId,
    );
  const original =
    offering && catalog.foods.find((entry) => entry.id === originalId);
  if (
    !saved ||
    !offering ||
    !original ||
    (saved.size &&
      !offering.serving_options?.some((option) => option.label === saved.size))
  )
    return catalogFoodNutrition(log.food, catalog.foods);
  const choices = savedChoiceKeys(offering, saved);
  if (choices.length !== saved.choices.length)
    return catalogFoodNutrition(log.food, catalog.foods);
  const nutrition = menuNutrition(
    original,
    offering,
    catalog.components,
    saved.size,
    choices,
  );
  return { ...nutrition, id: log.food.id, content_hash: log.food.content_hash };
}
