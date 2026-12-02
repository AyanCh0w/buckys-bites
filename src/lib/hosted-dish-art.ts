import { dishArtworkKey } from "./dish-artwork";

export type DishObject = {
  path: string;
  revision: string;
  food_item_id: string | null;
};
type Download = { revision: string; url: string; expires: number };
export type DishDownloads = Record<string, Download>;
export type DishImageIndex = Record<string, string>;
const lifetime = 24 * 60 * 60;

export async function updateDishDownloads(
  rows: DishObject[],
  previous: DishDownloads,
  sign: (
    paths: string[],
    seconds: number,
  ) => Promise<{ path: string | null; signedUrl: string | null }[]>,
  now = Date.now(),
) {
  const downloads: DishDownloads = {};
  const pending = [];
  for (const row of rows) {
    const old = previous[row.path];
    if (old?.revision === row.revision && old.expires > now + 10 * 60_000)
      downloads[row.path] = old;
    else pending.push(row);
  }
  for (let i = 0; i < pending.length; i += 100) {
    const batch = pending.slice(i, i + 100);
    const urls = new Map(
      (
        await sign(
          batch.map((row) => row.path),
          lifetime,
        )
      ).map((row) => [row.path, row.signedUrl]),
    );
    for (const row of batch) {
      const url = urls.get(row.path);
      if (!url) throw new Error("Dish image download unavailable");
      downloads[row.path] = {
        revision: row.revision,
        url: url + "&v=" + encodeURIComponent(row.revision),
        expires: now + lifetime * 1000,
      };
    }
  }
  return downloads;
}

export function indexDishDownloads(
  rows: DishObject[],
  downloads: DishDownloads,
) {
  const index: DishImageIndex = {};
  // Prefer the newest upload if several formats represent the same dish.
  for (const row of [...rows].sort((a, b) =>
    a.revision.localeCompare(b.revision),
  )) {
    const url = downloads[row.path]?.url;
    if (!url) continue;
    index[row.path.replace(/\.[^.]+$/, "")] = url;
    if (row.food_item_id) index[row.food_item_id] = url;
  }
  return index;
}

export function hostedDishArtwork(
  index: DishImageIndex | undefined,
  id: string,
  name: string,
) {
  const named = dishArtworkKey(name, false);
  return (
    index?.[`dishes/${id}`] ??
    index?.[id] ??
    index?.[named] ??
    index?.[dishArtworkKey(name)]
  );
}
