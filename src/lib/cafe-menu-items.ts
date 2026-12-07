import type { Food, Offering } from "./types";
import { cafeMenuCategory } from "./dining-locations";

export type CafeMenuItem = {
  food: Pick<Food, "id" | "food_item_id" | "name">;
  offering?: Offering;
  meal?: string;
};

export function itemCategory(item: CafeMenuItem) {
  return cafeMenuCategory(item.food, item.offering);
}
