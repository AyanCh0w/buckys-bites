import type { Food, Offering, ServingOption } from "./types";

type Measure = { amount: number; unit: string };

/** Normalize comparable portions; never compare a weight with a liquid volume. */
export function servingMeasure(text?: string | null): Measure | null {
  const value = text?.trim().toLowerCase();
  if (!value) return null;
  const counts: Record<string, number> = { single: 1, double: 2, triple: 3 };
  if (counts[value]) return { amount: counts[value], unit: "count" };
  const match = value.match(/^(\d+(?:\.\d+)?)\s*(.+)$/);
  if (!match || Number(match[1]) <= 0) return null;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount)) return null;
  const unit = match[2].replace(/\./g, "").replace(/\s+/g, " ").trim();
  if (/^(fl oz|fluid ounces?)$/.test(unit)) return { amount, unit: "fl oz" };
  if (/^(ml|milliliters?)$/.test(unit))
    return { amount: amount / 29.5735295625, unit: "fl oz" };
  if (/^(l|liters?)$/.test(unit))
    return { amount: (amount * 1000) / 29.5735295625, unit: "fl oz" };
  if (/^(oz|ounces?)$/.test(unit))
    return { amount: amount * 28.349523125, unit: "g" };
  if (/^(g|grams?)$/.test(unit)) return { amount, unit: "g" };
  if (/^(kg|kilograms?)$/.test(unit))
    return { amount: amount * 1000, unit: "g" };
  return { amount, unit: unit.replace(/s$/, "") };
}

export function servingRatio(
  selected?: string | null,
  reference?: string | null,
) {
  const a = servingMeasure(selected);
  const b = servingMeasure(reference);
  return a && b && a.unit === b.unit ? a.amount / b.amount : null;
}

function foodServing(food: Food) {
  const published = food.published_nutrition.servingSize;
  return (
    food.serving_description ??
    (published
      ? `${published.value} ${published.unit}`
      : food.estimated_nutrition?.serving)
  );
}

/** Keep in sync with benson_private.menu_size_factor in the save migration. */
export function menuSizeFactor(
  food: Food,
  offering: Offering | undefined,
  selected: ServingOption | undefined,
) {
  if (!selected) return null;
  if (selected.published_serving) return 1;
  const reference = offering?.serving_options?.find(
    (option) => option.published_serving,
  );
  const volume = servingMeasure(selected.label);
  const referenceVolume = food.estimated_nutrition?.reference_fl_oz;
  if (
    volume?.unit === "fl oz" &&
    referenceVolume &&
    Number.isFinite(referenceVolume) &&
    referenceVolume > 0
  )
    return volume.amount / referenceVolume;
  const publishedRatio =
    reference &&
    (servingRatio(selected.label, reference.label) ??
      servingRatio(selected.portion, reference.portion));
  if (publishedRatio != null) return publishedRatio;
  const serving = foodServing(food);
  const direct = servingRatio(selected.label, serving);
  if (direct != null) return direct;
  // The campus beverage panels use "oz" for the cup volume (e.g. a 12 oz latte).
  if (
    volume?.unit === "fl oz" &&
    serving?.match(/^\d+(?:\.\d+)?\s*oz$/i) &&
    Number.parseFloat(serving) > 0
  )
    return volume.amount / Number.parseFloat(serving);
  // Espresso's two-ounce reference is a double shot, even when the menu's
  // recipe-weight metadata includes water beyond the named shot count.
  if (
    /^espresso$/i.test(food.name) &&
    volume?.unit === "count" &&
    serving?.match(/^\d+(?:\.\d+)?\s*(?:fl\s*)?oz$/i) &&
    Number.parseFloat(serving) > 0
  )
    return volume.amount / Number.parseFloat(serving);
  return servingRatio(selected.portion, serving);
}
