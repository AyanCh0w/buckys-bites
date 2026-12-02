const dishAliases: Record<string, string> = {
  "guam-fiesta-platter": "guam-fiesta-platter-v2",
  "summer-three-bean-salad": "three-bean-salad",
  "wheat-berry-salad-with-feta": "wheat-berry-salad-with-feta-v2",
};

// Daily publications can give the same named dish a new food item ID.
export function dishArtworkKey(name: string, useAlias = true) {
  const slug = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `dishes/${useAlias ? (dishAliases[slug] ?? slug) : slug}`;
}
