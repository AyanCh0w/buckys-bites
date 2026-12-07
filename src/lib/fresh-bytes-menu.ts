import menu from "../data/fresh-bytes-menu.json";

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
