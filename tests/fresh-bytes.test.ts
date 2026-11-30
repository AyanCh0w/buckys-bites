import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import base from "../src/data/catalog.json";
import campus from "../src/data/campus-catalog.json";
import notices from "../src/data/cafe-closures.json";
import { withCampusMenus } from "../src/lib/campus-catalog";
import { withCafeClosures } from "../src/lib/cafe-closures";
import {
  campusCafeStatus,
  campusMenuEntries,
} from "../src/lib/dining-locations";
import { foodIsOpen } from "../src/lib/availability";
import {
  freshBytesMenuItems,
  freshBytesReferenceItems,
  freshBytesArtwork,
} from "../src/lib/fresh-bytes-menu";
import { itemCategory } from "../src/lib/cafe-menu-items";
import { campusPicks, currentMealPicks, homeSelection } from "../src/lib/home";
import type { AppData, Catalog } from "../src/lib/types";

const raw = {
  ...base,
  cafes: [...base.cafes, ...campus.cafes],
  foods: [...base.foods, ...campus.foods],
  services: [...base.services, ...campus.services],
  offerings: [...base.offerings, ...campus.offerings],
  stations: [...base.stations, ...campus.stations],
} as Catalog;
const cafeId = raw.cafes.find((c) => c.source_key === "fresh-bytes")!.id;
const at = (date: string, clock = "12:00") =>
  new Date(`${date}T${clock}:00-08:00`);

test("Fresh Bytes closure outranks stale lunches on every Thanksgiving break date", () => {
  for (const catalog of [
    raw,
    withCampusMenus(base as Catalog),
    withCafeClosures(raw),
  ]) {
    for (const day of [23, 24, 25, 26, 27]) {
      const date = `2026-11-${day}`;
      for (const clock of ["00:00", "07:30", "12:00", "14:30", "23:59"]) {
        const status = campusCafeStatus(
          catalog,
          "fresh-bytes",
          at(date, clock),
        );
        assert.equal(status.hours?.open, false, `${date} ${clock}`);
        assert.equal(status.hasMenu, false);
        assert.equal(status.hours?.label, "Closed for Thanksgiving break");
        assert.deepEqual(
          campusMenuEntries(catalog, "fresh-bytes", date, []),
          [],
        );
      }
    }
  }
});

test("closure uses Los Angeles dates, expires, and never recurs in another year", () => {
  assert.equal(
    campusCafeStatus(raw, "fresh-bytes", new Date("2026-11-23T07:59:59Z"))
      .closure,
    undefined,
  );
  assert.ok(
    campusCafeStatus(raw, "fresh-bytes", new Date("2026-11-23T08:00:00Z"))
      .closure,
  );
  assert.ok(
    campusCafeStatus(raw, "fresh-bytes", new Date("2026-11-28T07:59:59Z"))
      .closure,
  );
  assert.equal(
    campusCafeStatus(raw, "fresh-bytes", new Date("2026-11-28T08:00:00Z"))
      .closure,
    undefined,
  );
  assert.equal(
    campusCafeStatus(raw, "fresh-bytes", at("2027-11-26")).closure,
    undefined,
  );
});

test("normal published hours have exact opening/closing boundaries and unknown hours stay unknown", () => {
  for (const [clock, open] of [
    ["07:29", false],
    ["07:30", true],
    ["16:59", true],
    ["17:00", false],
  ] as const)
    assert.equal(
      campusCafeStatus(raw, "fresh-bytes", at("2026-11-19", clock)).hours?.open,
      open,
    );
  assert.equal(
    campusCafeStatus(raw, "fresh-bytes", at("2026-11-28")).hours,
    undefined,
  );
  const status = campusCafeStatus(
    raw,
    "fresh-bytes",
    at("2026-11-20", "18:00"),
  );
  assert.doesNotMatch(status.hours!.label, /Opens.*Nov 2[3-7]/);
});

test("cached/live catalog repair is immutable and idempotent, preserves other cafés and explicit closures", () => {
  const before = JSON.stringify(raw);
  const result = withCafeClosures(raw);
  assert.equal(JSON.stringify(raw), before);
  assert.equal(withCafeClosures(result), result);
  const enriched = withCampusMenus(result);
  assert.equal(withCampusMenus(enriched), enriched);
  assert.deepEqual(
    result.services.filter((s) => s.cafe_id !== cafeId),
    raw.services.filter((s) => s.cafe_id !== cafeId),
  );
  assert.equal(
    result.services.filter((s) => s.cafe_id === cafeId && s.status === "closed")
      .length,
    5,
  );
  const custom = {
    ...raw,
    services: [
      ...raw.services,
      {
        id: "maintenance",
        cafe_id: cafeId,
        service_date: "2026-11-19",
        status: "closed",
        name: "Closure",
        closure_message: "Closed for maintenance",
        starts_at: null,
        ends_at: null,
        last_successful_sync_at: null,
      },
    ],
  };
  assert.equal(
    campusCafeStatus(custom, "fresh-bytes", at("2026-11-19")).hours?.label,
    "Closed for maintenance",
  );
  assert.deepEqual(
    campusMenuEntries(custom, "fresh-bytes", "2026-11-19", []),
    [],
  );
});

test("closed Fresh Bytes dishes cannot leak into open-food badges or Home recommendations", () => {
  const date = "2026-11-26",
    now = at(date);
  const offerings = raw.offerings.filter((o) => o.cafe_id === cafeId);
  const ids = new Set(offerings.map((o) => o.food_version_id));
  for (const food of raw.foods.filter((f) => ids.has(f.id)))
    assert.equal(foodIsOpen(raw, food, now), false);
  assert.ok(
    campusPicks(raw, date, [], [], null, now).every(
      (p) => p.offering.cafe_id !== cafeId,
    ),
  );
  assert.ok(
    currentMealPicks(raw, [], null, [], now).dishes.every(
      (f) => !ids.has(f.id),
    ),
  );
  const data = { profile: { dietary: [] }, reviews: [] } as unknown as AppData;
  assert.ok(
    homeSelection(raw, data, null, now).unrated.every((f) => !ids.has(f.id)),
  );
});

test("illustrated reference menu stays browsable while closed without creating available offerings", () => {
  const items = freshBytesMenuItems(raw, "2026-11-26", []);
  assert.equal(items.length, 42);
  assert.ok(items.every((item) => item.reference && !item.offering));
  assert.deepEqual(
    Object.fromEntries(
      [...new Set(items.map(itemCategory))].map((section) => [
        section,
        items.filter((i) => itemCategory(i) === section).length,
      ]),
    ),
    {
      Desserts: 2,
      Smoothies: 4,
      Pastries: 20,
      Tapas: 8,
      "Milk Tea Bar": 8,
    },
  );
  assert.equal(new Set(items.map((i) => i.food.id)).size, items.length);
  const registered = readFileSync("src/data/assets.ts", "utf8");
  for (const item of freshBytesReferenceItems) {
    assert.ok(existsSync(`assets/${item.artwork}.webp`), item.artwork);
    assert.ok(registered.includes(`"${item.artwork}"`), item.artwork);
  }
});

test("saved menu respects dietary filters, source prices and live item deduplication", () => {
  const items = freshBytesMenuItems(raw, "2026-11-19", []);
  assert.equal(items.length, 42);
  assert.equal(items.filter((i) => !i.reference).length, 2);
  const vegan = freshBytesMenuItems(raw, "2026-11-26", ["Vegan"]);
  assert.ok(vegan.some((i) => i.food.name === "Strawnana"));
  assert.ok(
    !vegan.some((i) =>
      /Whole Milk|Mixed Berry Blast|Peach Paradise/.test(i.food.name),
    ),
  );
  assert.equal(
    vegan.find((i) => i.food.name === "Brown Sugar Boba (Oat Milk)")?.reference
      ?.price,
    8.4,
  );
  assert.ok(!items.some((i) => i.food.name === "Add Toppings"));
  const first = campusMenuEntries(raw, "fresh-bytes", "2026-11-19", [])[0];
  const changed = {
    ...raw,
    foods: raw.foods.map((f) =>
      f.id === first.food.id ? { ...f, dietary_tags: [] } : f,
    ),
  };
  assert.ok(
    !freshBytesMenuItems(changed, "2026-11-19", ["Vegetarian"]).some(
      (i) => i.food.name === first.food.name,
    ),
  );
});

test("app closure evidence matches the database migration", () => {
  const sql = readFileSync(
    "supabase/migrations/20261126090000_cafe_closures.sql",
    "utf8",
  );
  for (const notice of notices)
    for (const value of Object.values(notice)) assert.ok(sql.includes(value));
});

test("newly synced Fresh Bytes items retain their identities, prices, and artwork", () => {
  const entry = campusMenuEntries(raw, "fresh-bytes", "2026-11-19", [])[0];
  const smoothie = {
    ...entry.food,
    id: "new-smoothie-version",
    food_item_id: "new-smoothie",
    name: "Strawnana",
    dietary_tags: ["Vegan"],
  };
  const topping = {
    ...smoothie,
    id: "toppings",
    food_item_id: "toppings",
    name: "Add Toppings",
  };
  const catalog = {
    ...raw,
    foods: [...raw.foods, smoothie, topping],
    offerings: [
      ...raw.offerings,
      {
        ...entry.offering,
        id: "new-offering",
        food_version_id: smoothie.id,
        menu_section: "Smoothies",
        price: 8.25,
      },
      {
        ...entry.offering,
        id: "topping-offering",
        food_version_id: topping.id,
        menu_section: "Milk Tea Bar",
        price: 0.9,
      },
    ],
  };
  const items = freshBytesMenuItems(catalog, "2026-11-19", []);
  const matches = items.filter((i) => i.food.name === "Strawnana");
  assert.equal(matches.length, 1);
  assert.equal(matches[0].food.id, smoothie.id);
  assert.equal(matches[0].offering?.price, 8.25);
  assert.equal(matches[0].reference, undefined);
  assert.equal(
    freshBytesArtwork(matches[0].food.name),
    "fresh-bytes/strawnana",
  );
  assert.ok(!items.some((i) => i.food.name === "Add Toppings"));
});

test("snapshot collector recognizes special closures before stale dayparts and rejects wrong dates", () => {
  execFileSync("python3", [
    "-c",
    `
import sys
from pathlib import Path
from datetime import date
sys.path.insert(0, 'scripts/menu')
from fetch_scu_menu import parse_menu, published_closure
page = Path('tests/fixtures/fresh-bytes-closed.html').read_text()
url = 'https://scudining.cafebonappetit.com/cafe/fresh-bytes/2026-11-26/'
for content in [page, page + '\\nBamco.menu_items = {"stale": {"label": "Lunch"}};\\n']:
    result = parse_menu(content, url, url, 'fresh-bytes', date(2026,11,26))
    assert result['status'] == 'closed'
    assert result['closure_message'] == 'Closed for Thanksgiving Break'
    assert result['items'] == {} and result['placements'] == {}
assert published_closure(page, date(2026,11,22)) is None
assert published_closure(page, date(2026,11,28)) is None
assert published_closure('<p>Currently Closed</p>', date(2026,11,26)) is None
try:
    parse_menu(page.replace('/2026-11-26/', '/2026-11-25/'), url, url, 'fresh-bytes', date(2026,11,26))
except ValueError:
    pass
else:
    raise AssertionError('An unverified closure date was accepted')
`,
  ]);
});
