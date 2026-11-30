import menu from "../data/fresh-bytes-menu.json";
import { matchesDietary } from "./discovery";
import { campusMenuEntries } from "./dining-locations";
import type { CafeMenuItem } from "./cafe-menu-items";
import type { Catalog } from "./types";

export const freshBytesMenuDate = menu.date;
export const freshBytesMenuSource = menu.source;
export const freshBytesItemName = (name: string) =>
  name.replace(/^(San Francisco Fine Bakery|City Baking Co\.)\s+/, "");
export const freshBytesReferenceItems = menu.sections.flatMap(
  ({ name, items }) =>
    items
      .filter((item) => item.name !== "Add Toppings")
      .map((item) => ({ ...item, section: name })),
);
export const freshBytesToppings = menu.sections
  .find((section) => section.name === "Milk Tea Bar")
  ?.items.find((item) => item.name === "Add Toppings");

const normalizedName = (name: string) =>
  name.trim().toLowerCase().replace(/\s+/g, " ");

/** Shared artwork also follows newly synced database identities. */
export function freshBytesArtwork(name: string) {
  return freshBytesReferenceItems.find(
    (item) => normalizedName(item.name) === normalizedName(name),
  )?.artwork;
}

export function freshBytesMenuItems(
  catalog: Catalog,
  date: string,
  dietary: string[],
): CafeMenuItem[] {
  // Deduplicate against the unfiltered live menu so a changed dietary label
  // cannot reintroduce an excluded item through the saved reference.
  const published = campusMenuEntries(catalog, "fresh-bytes", date, []).filter(
    ({ food }) => normalizedName(food.name) !== "add toppings",
  );
  const listed = new Set(
    published.map(({ food }) => normalizedName(food.name)),
  );
  return [
    ...published
      .filter(({ food }) => matchesDietary(food, dietary))
      .map(({ food, offering, service }) => ({
        food,
        offering,
        meal: service.name === "All Day" ? undefined : service.name,
      })),
    ...freshBytesReferenceItems
      .filter(
        (item) =>
          !listed.has(normalizedName(item.name)) &&
          matchesDietary(item, dietary),
      )
      .map((item) => ({
        food: {
          id: item.id,
          food_item_id: item.id,
          name: freshBytesItemName(item.name),
        },
        reference: {
          id: item.id,
          section: item.section,
          price: item.price,
          artwork: item.artwork,
        },
      })),
  ];
}
