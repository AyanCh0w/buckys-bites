import test from "node:test";
import assert from "node:assert/strict";
import snapshot from "../src/data/catalog.json";
import { withCampusMenus, sampleDate } from "../src/lib/campus-catalog";
import {
  campusCafeStatus,
  campusMenuEntries,
} from "../src/lib/dining-locations";
import { foodIsOpen } from "../src/lib/availability";
import { browsingCatalog, kitchenMenus } from "../src/lib/menu";
import { canLogMenuFood } from "../src/lib/menu-options";
import type { Catalog } from "../src/lib/types";

const catalog = withCampusMenus(snapshot as Catalog);
const at = (clock: string, date = sampleDate) =>
  new Date(`${date}T${clock}:00-08:00`);
const kitchen = (key: string, time: Date) =>
  kitchenMenus(browsingCatalog(catalog), time).find((k) => k.key === key)!;

test("Fresh Bytes café hours and the dated tapas menu have separate boundaries", () => {
  const status = (clock: string) =>
    campusCafeStatus(catalog, "fresh-bytes", at(clock));
  assert.equal(status("07:29").hours?.label, "Opens 7:30 AM");
  assert.equal(status("07:30").hours?.label, "Closes 5 PM");
  assert.equal(status("16:59").hours?.open, true);
  assert.equal(status("17:00").hours?.label, "Opens tomorrow 7:30 AM");
  assert.equal(status("12:00").info?.daily.length, 5);
  const entries = campusMenuEntries(catalog, "fresh-bytes", sampleDate, []);
  assert.equal(entries.length, 8);
  const shrimp = entries.find((entry) => entry.food.name === "spiced shrimp");
  const side = shrimp?.offering.website_options?.values?.[0];
  assert.equal(side?.label, "succotash");
  assert.ok(side?.side_nutrition_details?.servingSize);
  const { food, service } = entries[0];
  const ids = new Set([service.id]);
  assert.equal(foodIsOpen(catalog, food, at("10:29"), ids), false);
  assert.equal(foodIsOpen(catalog, food, at("10:30"), ids), true);
  assert.equal(foodIsOpen(catalog, food, at("14:30"), ids), false);
});

test("Cellar Market publishes operating hours with no listed food", () => {
  const status = (clock: string) =>
    campusCafeStatus(catalog, "cellar-market", at(clock));
  assert.equal(status("09:29").hours?.open, false);
  assert.equal(status("09:30").hours?.label, "Closes 11 PM");
  assert.equal(status("23:00").hours?.open, false);
  assert.equal(status("12:00").hasMenu, false);
  assert.equal(status("12:00").info?.weekly.length, 4);
  assert.deepEqual(
    campusMenuEntries(catalog, "cellar-market", sampleDate, []),
    [],
  );
});

test("Marketplace kitchens open and close at their published meal times", () => {
  assert.equal(kitchen("spice-market", at("14:30")).hours.label, "Opens 5 PM");
  assert.equal(kitchen("spice-market", at("17:00")).hours.label, "Closes 9 PM");
  assert.equal(kitchen("fire", at("20:59")).open, true);
  assert.equal(kitchen("fire", at("21:00")).open, false);
  assert.equal(kitchen("global-grill", at("17:30")).open, false);
  assert.equal(kitchen("soup", at("12:00")).open, true);
});

test("missing dates do not inherit earlier café hours, kitchen times, or dishes", () => {
  const time = at("12:00", "2027-06-10");
  assert.equal(
    campusCafeStatus(catalog, "cellar-market", time).hours,
    undefined,
  );
  for (const entry of kitchenMenus(browsingCatalog(catalog), time)) {
    assert.equal(entry.open, false);
    assert.equal(entry.featured, undefined);
  }
});

test("newer website publications, including empty menus, outrank the bundled day", () => {
  const cafe = catalog.cafes.find((c) => c.source_key === "fresh-bytes")!;
  const current = {
    ...catalog,
    offerings: catalog.offerings.filter((o) => o.cafe_id !== cafe.id),
  };
  assert.deepEqual(
    campusMenuEntries(withCampusMenus(current), "fresh-bytes", sampleDate, []),
    [],
  );
  const legacy = {
    ...catalog,
    services: catalog.services.map((s) =>
      s.cafe_id === cafe.id && s.service_date === sampleDate
        ? { ...s, service_date: "2026-12-08", website_verified: false }
        : s,
    ),
  };
  assert.deepEqual(
    campusMenuEntries(withCampusMenus(legacy), "fresh-bytes", "2026-12-08", []),
    [],
  );
});

test("source-only references cannot be submitted as database food or option IDs", () => {
  const { food, offering } = campusMenuEntries(
    catalog,
    "fresh-bytes",
    sampleDate,
    [],
  )[0];
  assert.equal(canLogMenuFood({ id: "website:food:dish" }), false);
  assert.equal(
    canLogMenuFood(
      { id: "stored-food" },
      {
        ...offering,
        id: "website:offer:dish",
        serving_options: [{ label: "small" }],
      },
    ),
    false,
  );
  assert.equal(canLogMenuFood({ ...food, id: "stored-food" }), true);
});
