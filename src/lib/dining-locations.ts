import { kitchenHours } from "./availability";
import { campusDate } from "./domain";
import { matchesDietary } from "./discovery";
import { cafeClosure } from "./cafe-closures";
import type { Catalog } from "./types";

// Mission Bakery and Marketplace are both in Benson Memorial Center.
export const diningLocations = [
  {
    key: "benson",
    label: "Benson",
    name: "Benson",
    art: "marketplace-2",
  },
  {
    key: "the-sunstream-cafe",
    label: "Sunstream",
    name: "Sunstream Café",
    art: "the-sunstream-cafe",
  },
  {
    key: "fresh-bytes",
    label: "Fresh Bytes",
    name: "Fresh Bytes",
    art: "fresh-bytes",
  },
  {
    key: "cadence-cyber-cafe",
    label: "Cadence",
    name: "Cadence Cyber Café",
    art: "cadence-cyber-cafe",
  },
  {
    key: "side-bar-cafe",
    label: "Side Bar",
    name: "Side Bar Cafe",
    art: "side-bar-cafe",
  },
  {
    key: "cellar-market",
    label: "Cellar",
    name: "Cellar Market",
    art: "cellar-market",
  },
] as const;

export type DiningLocation = (typeof diningLocations)[number];

export function locationCatalog(
  catalog: Catalog,
  key: DiningLocation["key"],
): Catalog {
  const cafes = catalog.cafes.filter((cafe) =>
    key === "benson"
      ? cafe.source_key === "marketplace-2" ||
        cafe.source_key === "mission-bakery"
      : cafe.source_key === key,
  );
  const ids = new Set(cafes.map((cafe) => cafe.id));
  return {
    ...catalog,
    cafes,
    stations: catalog.stations.filter((station) => ids.has(station.cafe_id)),
    services: catalog.services.filter((service) => ids.has(service.cafe_id)),
    offerings: catalog.offerings.filter((offering) =>
      ids.has(offering.cafe_id),
    ),
  };
}

export function campusCafeStatus(catalog: Catalog, key: string, now: Date) {
  const cafe = catalog.cafes.find((entry) => entry.source_key === key);
  const services = catalog.services.filter(
    (service) => service.cafe_id === cafe?.id,
  );
  const date = campusDate(now);
  const today = services.filter((service) => service.service_date === date);
  const closure = cafe && cafeClosure(catalog, cafe.id, date);
  const published = today.filter((service) => service.status === "published");
  const ids = new Set(published.map((service) => service.id));
  const hasMenu =
    !closure &&
    catalog.offerings.some(
      (offering) => offering.is_listed && ids.has(offering.menu_service_id),
    );
  const info =
    cafe?.website_info?.date === date ? cafe.website_info : undefined;
  const overnight =
    cafe?.website_info?.daily.filter(
      (row) =>
        row.starts_at &&
        row.ends_at &&
        Date.parse(row.starts_at) <= +now &&
        +now < Date.parse(row.ends_at),
    ) ?? [];
  const windows = info
    ? info.daily.filter((row) => row.starts_at && row.ends_at)
    : [...published.filter((s) => s.starts_at && s.ends_at), ...overnight];
  const next = info?.next_window;
  const scheduled = next && windows.length ? [...windows, next] : windows;
  const hours = closure
    ? { open: false, label: closure.closure_message ?? "Closed today" }
    : windows.length
      ? kitchenHours(
          scheduled.map((row) => ({
            starts_at: row.starts_at ?? null,
            ends_at: row.ends_at ?? null,
            status: "published",
          })),
          now,
        )
      : undefined;
  return { cafe, info, closure, hasMenu, hours };
}

export function campusMenuEntries(
  catalog: Catalog,
  cafeKey: string,
  date: string,
  dietary: string[],
) {
  const cafe = catalog.cafes.find((entry) => entry.source_key === cafeKey);
  if (!cafe) return [];
  if (cafeClosure(catalog, cafe.id, date)) return [];
  const dated = catalog.services.filter(
    (s) => s.cafe_id === cafe.id && s.service_date === date,
  );
  if (dated.some((service) => service.status === "closed")) return [];
  const services = new Map(
    dated.filter((s) => s.status === "published").map((s) => [s.id, s]),
  );
  const foods = new Map(catalog.foods.map((food) => [food.id, food]));
  return catalog.offerings
    .flatMap((offering) => {
      if (!offering.is_listed || offering.cafe_id !== cafe.id) return [];
      const service = services.get(offering.menu_service_id);
      const food = foods.get(offering.food_version_id);
      return service && food && matchesDietary(food, dietary)
        ? [{ offering, food, service }]
        : [];
    })
    .sort((a, b) => a.offering.sort_order - b.offering.sort_order);
}

export function cafeMenuCategory(
  _food: Pick<Catalog["foods"][number], "name">,
  offering?: Catalog["offerings"][number],
) {
  return offering?.menu_section?.trim() || "Other items";
}
