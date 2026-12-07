import notices from "../data/cafe-closures.json";
import { shiftDate } from "./domain";
import type { Catalog, Service } from "./types";

/** A dated closure outranks both a menu publication and the weekly schedule. */
export function cafeClosure(catalog: Catalog, cafeId: string, date: string) {
  const explicit = catalog.services.find(
    (s) =>
      s.cafe_id === cafeId && s.service_date === date && s.status === "closed",
  );
  if (explicit) return explicit;
  const cafe = catalog.cafes.find((c) => c.id === cafeId);
  if (cafe?.website_info?.date === date) return undefined;
  const notice = notices.find(
    (n) => n.cafe === cafe?.source_key && n.start <= date && date <= n.end,
  );
  if (!notice) return undefined;
  return {
    id: `closure:${cafeId}:${date}`,
    cafe_id: cafeId,
    service_date: date,
    name: "Closure",
    status: "closed",
    closure_message: notice.message,
    starts_at: null,
    ends_at: null,
    last_successful_sync_at: null,
  } satisfies Service;
}

/** Apply verified notices to bundled, cached and refreshed catalogs alike. */
export function withCafeClosures(catalog: Catalog): Catalog {
  const closures = new Map<string, Service>();
  for (const notice of notices) {
    const cafe = catalog.cafes.find((c) => c.source_key === notice.cafe);
    if (!cafe) continue;
    for (
      let date = notice.start;
      date <= notice.end;
      date = shiftDate(date, 1)
    ) {
      const closure = cafeClosure(catalog, cafe.id, date);
      if (closure) closures.set(`${cafe.id}:${date}`, closure);
    }
  }
  for (const service of catalog.services) {
    if (service.status === "closed")
      closures.set(`${service.cafe_id}:${service.service_date}`, service);
  }
  const withdrawn = new Set<string>();
  let changed = false;
  const services = catalog.services.map((service) => {
    if (!closures.has(`${service.cafe_id}:${service.service_date}`))
      return service;
    withdrawn.add(service.id);
    if (service.status !== "published") return service;
    changed = true;
    return { ...service, status: "unpublished" };
  });
  const ids = new Set(services.map((s) => s.id));
  for (const closure of closures.values()) {
    if (ids.has(closure.id)) continue;
    services.push(closure);
    changed = true;
  }
  const offerings = catalog.offerings.map((offering) => {
    if (!offering.is_listed || !withdrawn.has(offering.menu_service_id))
      return offering;
    changed = true;
    return { ...offering, is_listed: false };
  });
  return changed ? { ...catalog, services, offerings } : catalog;
}
