import { normalizeHomeLayout } from "./home-layout";
import { goalsForProfile } from "./nutrition-goals";
import type { Goals, Profile } from "./types";

export function normalizePreferences(value: unknown) {
  const saved =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Partial<Profile>)
      : {};
  const rawGoals =
    saved.goals &&
    typeof saved.goals === "object" &&
    !Array.isArray(saved.goals)
      ? saved.goals
      : undefined;
  const goals = Object.fromEntries(
    Object.entries(goalsForProfile({ ...saved, goals: rawGoals })).filter(
      ([key, amount]) =>
        [
          "calories_kcal",
          "protein_g",
          "carbohydrate_g",
          "total_fat_g",
          "fiber_g",
          "sugar_g",
          "sodium_mg",
          "saturated_fat_g",
        ].includes(key) &&
        typeof amount === "number" &&
        Number.isFinite(amount) &&
        amount > 0 &&
        amount <= 100000,
    ),
  ) as Goals;
  return {
    goals,
    goals_initialized: true,
    dietary: Array.isArray(saved.dietary)
      ? [
          ...new Set(
            saved.dietary.filter((tag) =>
              ["Vegetarian", "Vegan"].includes(tag),
            ),
          ),
        ]
      : [],
    starred_kitchens: Array.isArray(saved.starred_kitchens)
      ? [
          ...new Set(
            saved.starred_kitchens.filter(
              (key) => typeof key === "string" && key.length > 0,
            ),
          ),
        ]
      : undefined,
    haptics: typeof saved.haptics === "boolean" ? saved.haptics : true,
    home_layout: normalizeHomeLayout(saved.home_layout),
  };
}
