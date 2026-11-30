import type { Food, Offering } from "./types";
import { cafeMenuCategory } from "./dining-locations";

// Saved menu references have no database identity and must never be logged as
// catalog foods. They share presentation with dated offerings, not availability.
export type CafeMenuItem = {
  food: Pick<Food, "id" | "food_item_id" | "name">;
  offering?: Offering;
  meal?: string;
  reference?: {
    id: string;
    section: string;
    price: number;
    artwork: string;
  };
};

export function itemCategory(item: CafeMenuItem) {
  return item.reference?.section ?? cafeMenuCategory(item.food, item.offering);
}
