export const MEALS = [
  "Breakfast",
  "Lunch",
  "Dinner",
  "Dessert",
  "Snack",
] as const;

export function validServings(servings: number) {
  return Number.isFinite(servings) && servings > 0 && servings <= 100;
}

export function parseServings(value: string): number | null {
  const raw = value.trim().replace(",", ".");
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)) return null;
  const number = Number(raw);
  return validServings(number) ? number : null;
}

export function validateFoodLog(
  servings: number,
  meal: string,
  eatenAt?: string,
  now = Date.now(),
) {
  if (!validServings(servings))
    throw new Error(
      "Enter a portion greater than 0 and no more than 100 servings.",
    );
  if (!(MEALS as readonly string[]).includes(meal))
    throw new Error("Choose a meal period.");
  if (eatenAt !== undefined) {
    const time = Date.parse(eatenAt);
    if (!Number.isFinite(time) || time > now || time < now - 30 * 86400000)
      throw new Error("Choose an eating time in the past 30 days.");
  }
}
