import test from "node:test";
import assert from "node:assert/strict";
import base from "../src/data/catalog.json";
import { withArchivedCampusMenus } from "../src/lib/campus-catalog";
import {
  loggedFoodNutrition,
  withCatalogNutrition,
} from "../src/lib/catalog-nutrition";
import {
  initialChoices,
  initialSize,
  toggleChoice,
} from "../src/lib/menu-options";
import { menuNutrition } from "../src/lib/menu-nutrition";
import {
  nutritionAmount,
  nutritionFields,
  resolveFoodNutrition,
} from "../src/lib/nutrition-values";
import { menuSizeFactor, servingRatio } from "../src/lib/serving-size";
import {
  foodNutritionFacts,
  isEstimatedNutrient,
} from "../src/lib/nutrition-display";
import { nutritionTotals } from "../src/lib/domain";
import type { Catalog, Food, FoodLog } from "../src/lib/types";

const catalog = withCatalogNutrition(withArchivedCampusMenus(base as Catalog));

test("older blank size logs recover without changing their identity or substituting newer recipes", () => {
  const { food, offering } = dish("Iced Latte");
  const log = {
    food: {
      ...food,
      id: "old-log-version",
      calories_kcal: null,
      content_hash: `logged-configuration:${food.id}:old`,
      published_nutrition: {},
      nutrition_source: "unavailable",
    },
    menu_selection: { offering_id: offering.id, size: "16 fl oz", choices: [] },
  } as unknown as FoodLog;
  const recovered = loggedFoodNutrition(log, catalog);
  assert.equal(recovered.id, "old-log-version");
  assert.equal(recovered.calories_kcal, 120);
  const changed = {
    ...catalog,
    offerings: catalog.offerings.map((entry) =>
      entry.id === offering.id
        ? { ...entry, food_version_id: "new-recipe" }
        : entry,
    ),
  };
  assert.equal(loggedFoodNutrition(log, changed).calories_kcal, null);
});
function dish(name: string) {
  const offering = catalog.offerings.find(
    (entry) =>
      entry.is_listed &&
      catalog.foods.some(
        (food) => food.id === entry.food_version_id && food.name === name,
      ),
  )!;
  assert.ok(offering, name);
  return {
    offering,
    food: catalog.foods.find((food) => food.id === offering.food_version_id)!,
  };
}
function select(name: string, size?: string, labels?: string[]) {
  const { food, offering } = dish(name);
  const choices = labels
    ? (offering.modifier_groups
        ?.flatMap((group) => group.options)
        .filter((option) => labels.includes(option.label))
        .map((option) => option.key) ?? [])
    : initialChoices(offering);
  return menuNutrition(
    food,
    offering,
    catalog.components,
    size ?? initialSize(offering),
    choices,
  );
}

test("drinks scale all facts, retain add-ons once, and update estimate metadata", () => {
  assert.equal(select("Iced Latte", "12 fl oz").calories_kcal, 90);
  const medium = select("Iced Latte", "16 fl oz");
  assert.equal(medium.calories_kcal, 120);
  assert.equal(medium.protein_g, 8);
  assert.equal(medium.sodium_mg, 120);
  assert.equal(medium.estimated_nutrition?.nutrients.calories.value, "120");
  assert.equal(medium.estimated_nutrition?.reference_fl_oz, 16);
  assert.equal(medium.serving_description, "16 fl oz");
  assert.equal(isEstimatedNutrient(medium, "calories"), true);
  assert.equal(select("Iced Latte", "20 fl oz").calories_kcal, 150);
  assert.equal(
    select("Iced Latte", "20 fl oz", ["Add Vanilla Cold Foam"]).calories_kcal,
    280,
  );
  assert.equal(
    select("Holiday Spice Latte", "16 fl oz").calories_kcal,
    266.6667,
  );
  assert.equal(select("Espresso", "double").calories_kcal, 5);
  assert.equal(select("Espresso", "triple").calories_kcal, 7.5);
  assert.equal(select("Espresso", "triple").carbohydrate_g, 0.75);
  const smallTea = select("Iced Tea", "12 fl oz");
  const largeTea = select("Iced Tea", "20 fl oz");
  assert.equal(largeTea.calories_kcal, 6.6667);
  assert.equal(
    largeTea.estimated_nutrition?.nutrients.calories.value,
    "6.6667",
  );
  assert.equal(smallTea.estimated_nutrition?.reference_fl_oz, 12);
  assert.deepEqual(
    nutritionTotals([{ food: medium, servings: 2 } as FoodLog]).calories_kcal,
    { value: 240, missing: 0 },
  );
});

test("scoops, slices, whole pies and compatible measured portions scale consistently", () => {
  const single = select("Vanilla Ice Cream", "single");
  const double = select("Vanilla Ice Cream", "double");
  for (const [field] of nutritionFields)
    assert.equal(double[field], single[field]! * 2, field);
  const pizza = dish("Margherita Pizza");
  assert.equal(
    menuSizeFactor(
      pizza.food,
      pizza.offering,
      pizza.offering.serving_options![0],
    ),
    27.29 / 10.8,
  );
  assert.equal(
    select("Margherita Pizza", "whole pie").calories_kcal,
    Number(((pizza.food.calories_kcal! * 27.29) / 10.8).toFixed(4)),
  );
  assert.equal(servingRatio("200 g", "100 g"), 2);
  assert.equal(servingRatio("0.5 kg", "250 g"), 2);
  assert.equal(servingRatio("16 fl. oz.", "8 fluid ounces"), 2);
  assert.equal(servingRatio("2 slices", "1 slice"), 2);
  assert.equal(servingRatio("200 g", "100 ml"), null);
  assert.equal(servingRatio("16 fl oz", "0 fl oz"), null);
});

test("every listed menu size has finite calories and macros, including zero calorie drinks", () => {
  let checked = 0;
  for (const offering of catalog.offerings.filter((entry) => entry.is_listed)) {
    const food = catalog.foods.find(
      (entry) => entry.id === offering.food_version_id,
    )!;
    for (const size of offering.serving_options ?? []) {
      const nutrition = menuNutrition(
        food,
        offering,
        catalog.components,
        size.label,
        initialChoices(offering),
      );
      for (const [field, key] of nutritionFields) {
        assert.ok(
          nutrition[field] != null && Number.isFinite(nutrition[field]),
          `${food.name} / ${size.label} / ${field}`,
        );
        assert.ok(
          foodNutritionFacts(nutrition)[key]?.value.trim(),
          `${food.name} / ${key}`,
        );
      }
      checked++;
    }
  }
  assert.ok(checked > 200);
  assert.equal(select("Cold Brew", "20 fl oz").calories_kcal, 0);
  assert.equal(
    select("Fountain Drink 16oz", undefined, ["Diet Coke"]).calories_kcal,
    0,
  );
});

test("ingredient changes keep the base recipe, use available estimates and handle empty builders", () => {
  const { food, offering } = dish("Signature Smash Burger");
  const choices = initialChoices(offering);
  const cheese = offering
    .modifier_groups!.flatMap((group) => group.options)
    .find((option) => option.label === "American cheese")!;
  const lessCheese = menuNutrition(
    food,
    offering,
    catalog.components,
    undefined,
    choices.filter((key) => key !== cheese.key),
  );
  assert.ok(
    lessCheese.calories_kcal! > 900 &&
      lessCheese.calories_kcal! < food.calories_kcal!,
  );
  assert.ok(!lessCheese.incomplete_nutrients?.includes("calories_kcal"));
  const pasta = select("BYO Pasta - Full Portion", undefined, [
    "Spaghetti",
    "No Sauce",
  ]);
  assert.ok(pasta.calories_kcal! > 100);
  assert.ok(pasta.protein_g! > 0);
  assert.equal(select("Poke Bowl", undefined, []).calories_kcal, 0);
  const substitute = select("Iced Latte", "16 fl oz", ["Oat Milk"]);
  assert.equal(substitute.calories_kcal, 120);
  assert.ok(substitute.incomplete_nutrients?.includes("calories_kcal"));
  const unknownSize = menuNutrition(
    food,
    { ...offering, serving_options: [{ label: "Large" }] },
    catalog.components,
    "Large",
    choices,
  );
  assert.equal(unknownSize.calories_kcal, food.calories_kcal);
  assert.ok(unknownSize.incomplete_nutrients?.includes("calories_kcal"));
});

test("each selectable modifier keeps calories and macros populated", () => {
  const seen = new Set<string>();
  for (const offering of catalog.offerings.filter((entry) => entry.is_listed)) {
    const food = catalog.foods.find(
      (entry) => entry.id === offering.food_version_id,
    )!;
    for (const group of offering.modifier_groups ?? [])
      for (const option of group.options) {
        const key = `${food.id}:${option.key}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const choices = toggleChoice(initialChoices(offering), group, option);
        const nutrition = menuNutrition(
          food,
          offering,
          catalog.components,
          initialSize(offering),
          choices,
        );
        for (const [field] of nutritionFields.slice(0, 4))
          assert.ok(
            nutrition[field] != null && Number.isFinite(nutrition[field]),
            `${food.name} / ${option.label} / ${field}`,
          );
      }
  }
  assert.ok(seen.size > 100);
});

test("bounded, blank, and numeric-only panels recover facts without making unknown values zero", () => {
  assert.equal(
    nutritionAmount(
      { proteinContent: { value: "< 1", unit: "g" } },
      "proteinContent",
      "g",
    ),
    0.5,
  );
  assert.equal(
    nutritionAmount(
      { proteinContent: { value: "", unit: "g" } },
      "proteinContent",
      "g",
    ),
    null,
  );
  const food: Food = {
    ...dish("Iced Latte").food,
    protein_g: null,
    published_nutrition: {
      proteinContent: { value: "< 1", unit: "g", label: "Protein" },
    },
  };
  const resolved = resolveFoodNutrition(food);
  assert.equal(resolved.protein_g, 0.5);
  assert.equal(resolved.published_nutrition.proteinContent.value, "< 1");
  assert.equal(foodNutritionFacts(resolved).calories.value, "90");
  assert.equal(food.protein_g, null);
  assert.equal(
    initialSize({
      ...dish("Iced Latte").offering,
      serving_options: [{ label: "12 fl oz" }],
    }),
    "12 fl oz",
  );
});
