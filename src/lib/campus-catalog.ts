import campus from "../data/campus-catalog.json";
import base from "../data/catalog.json";
import websiteDay from "../data/website-menu.json";
import type { Catalog } from "./types";
import { withCafeClosures } from "./cafe-closures";

type WebsiteDay = Pick<
  Catalog,
  "cafes" | "stations" | "services" | "offerings" | "foods" | "components"
>;
const archived = websiteDay as WebsiteDay;
export const sampleDate = archived.cafes[0].website_info!.date;
export const sampleMenuTime = new Date(
  archived.cafes[0].website_info!.captured_at,
);

function includeMissing<T extends { id: string }>(live: T[], saved: T[]) {
  const existing = new Set(live.map((row) => row.id));
  return [...live, ...saved.filter((row) => !existing.has(row.id))];
}

/** Install the dated website snapshot for cafés that have not received a newer publication. */
function withWebsiteDay(live: Catalog, sample = false): Catalog {
  const byKey = new Map(live.cafes.map((cafe) => [cafe.source_key, cafe]));
  const saved = archived.cafes.filter(
    (cafe) =>
      sample ||
      (byKey.get(cafe.source_key)?.website_info?.date ?? "") < sampleDate,
  );
  if (!saved.length) return live;

  const ids = new Map(
    saved.map((cafe) => [cafe.id, byKey.get(cafe.source_key)?.id ?? cafe.id]),
  );
  const replaced = new Set(ids.values());
  const retainedClosures = new Set(
    live.services
      .filter(
        (s) =>
          !sample && s.service_date === sampleDate && s.status === "closed",
      )
      .map((s) => s.cafe_id),
  );
  const replacedServices = new Set(
    live.services
      .filter(
        (service) =>
          replaced.has(service.cafe_id) &&
          service.service_date === sampleDate &&
          !retainedClosures.has(service.cafe_id),
      )
      .map((service) => service.id),
  );
  const services = archived.services
    .filter(
      (s) => ids.has(s.cafe_id) && !retainedClosures.has(ids.get(s.cafe_id)!),
    )
    .map((s) => ({ ...s, cafe_id: ids.get(s.cafe_id)! }));
  const serviceIds = new Set(services.map((s) => s.id));
  const liveStations = new Map(
    live.stations.map((s) => [s.cafe_id + ":" + s.source_key, s.id]),
  );
  const stations = archived.stations.filter((s) => ids.has(s.cafe_id));
  const stationIds = new Map(
    stations.map((s) => [
      s.id,
      liveStations.get(ids.get(s.cafe_id) + ":" + s.source_key) ?? s.id,
    ]),
  );
  const offerings = archived.offerings
    .filter((o) => serviceIds.has(o.menu_service_id))
    .map((o) => ({
      ...o,
      cafe_id: ids.get(o.cafe_id)!,
      station_id: o.station_id && stationIds.get(o.station_id)!,
    }));
  return {
    ...live,
    cafes: [
      ...live.cafes.filter((c) => !replaced.has(c.id)),
      ...saved.map((c) => ({ ...c, id: ids.get(c.id)! })),
    ],
    stations: includeMissing(
      live.stations,
      stations.map((s) => ({
        ...s,
        id: stationIds.get(s.id)!,
        cafe_id: ids.get(s.cafe_id)!,
      })),
    ),
    services: [
      ...live.services.filter((s) => !replacedServices.has(s.id)),
      ...services,
    ],
    offerings: [
      ...live.offerings.filter((o) => !replacedServices.has(o.menu_service_id)),
      ...offerings,
    ],
    foods: includeMissing(live.foods, archived.foods),
    components: includeMissing(live.components, archived.components),
  };
}

export function withSampleDay(live: Catalog): Catalog {
  return withWebsiteDay(live, true);
}

// Older offline caches and servers can contain just the two Benson cafés.
// Once a café is present in the server catalog, its publication is authoritative.
export function withCampusMenus(catalog: Catalog): Catalog {
  const merged = withWebsiteDay(withArchivedCampusMenus(catalog));
  // Older servers also returned inferred future menus. Only new-format
  // verified services or the dated website snapshot can supply those dates.
  const unverified = new Set(
    merged.services
      .filter(
        (s) =>
          s.service_date >= sampleDate &&
          s.status === "published" &&
          !s.website_verified,
      )
      .map((s) => s.id),
  );
  return unverified.size
    ? {
        ...merged,
        services: merged.services.map((s) =>
          unverified.has(s.id) ? { ...s, status: "unpublished" } : s,
        ),
        offerings: merged.offerings.map((o) =>
          unverified.has(o.menu_service_id) ? { ...o, is_listed: false } : o,
        ),
      }
    : merged;
}

/** Read older, dated catalogs for account history and archive compatibility. */
export function withArchivedCampusMenus(catalog: Catalog): Catalog {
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
