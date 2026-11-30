import campus from "../data/campus-catalog.json";
import base from "../data/catalog.json";
import type { Catalog } from "./types";
import { withCafeClosures } from "./cafe-closures";

// Lunch during a full service day in the bundled November 2026 publication.
export const sampleMenuTime = new Date("2026-11-18T12:15:00-08:00");
const sampleDate = "2026-11-18";

function includeMissing<T extends { id: string }>(live: T[], archived: T[]) {
  const existing = new Set(live.map((row) => row.id));
  return [...live, ...archived.filter((row) => !existing.has(row.id))];
}

/** Restore the published sample day even when a server retains only recent menus. */
export function withSampleDay(live: Catalog): Catalog {
  const archived = withCampusMenus(base as Catalog);
  const services = archived.services.filter(
    (s) => s.service_date === sampleDate,
  );
  const ids = new Set(services.map((s) => s.id));
  const liveDay = new Set(
    live.services.filter((s) => s.service_date === sampleDate).map((s) => s.id),
  );
  const linkedFoods = new Set(live.links.map((link) => link.food_version_id));
  return {
    ...live,
    services: [...live.services.filter((s) => !liveDay.has(s.id)), ...services],
    offerings: [
      ...live.offerings.filter((o) => !liveDay.has(o.menu_service_id)),
      ...archived.offerings.filter((o) => ids.has(o.menu_service_id)),
    ],
    cafes: includeMissing(live.cafes, archived.cafes),
    stations: includeMissing(live.stations, archived.stations),
    foods: includeMissing(live.foods, archived.foods),
    components: includeMissing(live.components, archived.components),
    links: [
      ...live.links,
      ...archived.links.filter(
        (link) => !linkedFoods.has(link.food_version_id),
      ),
    ],
  };
}

// Older offline caches and servers can contain just the two Benson cafés.
// Once a café is present in the server catalog, its publication is authoritative.
export function withCampusMenus(catalog: Catalog): Catalog {
  return withCafeClosures(mergeCampusMenus(catalog));
}

function mergeCampusMenus(catalog: Catalog): Catalog {
  const present = new Set(catalog.cafes.map((cafe) => cafe.source_key));
  const missing = campus.cafes.filter((cafe) => !present.has(cafe.source_key));
  const illustrated = new Set(
    catalog.images.filter((image) => image.path).map((image) => image.foodId),
  );
  const extraImages = campus.images.filter(
    (image) => !illustrated.has(image.foodId),
  );
  const images = extraImages.length
    ? [...catalog.images, ...extraImages]
    : catalog.images;
  if (!missing.length)
    return images === catalog.images ? catalog : { ...catalog, images };
  const cafeIds = new Set(missing.map((cafe) => cafe.id));
  const offerings = campus.offerings.filter((offering) =>
    cafeIds.has(offering.cafe_id),
  );
  const versions = new Set(
    offerings.map((offering) => offering.food_version_id),
  );
  for (const food of catalog.foods) versions.delete(food.id);
  const bundledFoods = [...campus.foods, ...base.foods] as Catalog["foods"];
  return {
    ...catalog,
    images,
    cafes: [...catalog.cafes, ...missing],
    stations: [
      ...catalog.stations,
      ...campus.stations.filter((s) => cafeIds.has(s.cafe_id)),
    ],
    services: [
      ...catalog.services,
      ...campus.services.filter((s) => cafeIds.has(s.cafe_id)),
    ],
    offerings: [...catalog.offerings, ...offerings],
    foods: [
      ...catalog.foods,
      ...bundledFoods.filter((food) => versions.has(food.id)),
    ],
  };
}
