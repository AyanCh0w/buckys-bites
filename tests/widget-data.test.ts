import test from "node:test";
import assert from "node:assert/strict";
import {
  buildWidgetSnapshot,
  rotateWidgetItems,
  widgetMeal,
} from "../src/lib/widget-data";
import type {
  AppData,
  Catalog,
  Food,
  Offering,
  Review,
  Service,
} from "../src/lib/types";

const date = "2026-11-18";
const now = new Date("2026-11-18T20:00:00Z");
const food = (id: string): Food => ({
  id,
  food_item_id: id,
  name: id,
  description: null,
  ingredients_text: null,
  serving_description: null,
  dietary_tags: [],
  allergen_tags: [],
  allergen_information_available: false,
  nutrition_source: "test",
  source_url: "",
  captured_at: now.toISOString(),
  published_nutrition: {},
  calories_kcal: 400,
  protein_g: 20,
  carbohydrate_g: null,
  total_fat_g: null,
  fiber_g: null,
  sugar_g: null,
  sodium_mg: null,
  saturated_fat_g: null,
});
const service = (id: string, cafe = "benson", name = "Lunch"): Service => ({
  id,
  cafe_id: cafe,
  name,
  service_date: date,
  status: "published",
  starts_at: "2026-11-18T19:00:00Z",
  ends_at: "2026-11-18T22:30:00Z",
  last_successful_sync_at: now.toISOString(),
});
const offering = (
  id: string,
  station: string,
  menu = "lunch",
  cafe = "benson",
): Offering => ({
  id: `offer-${id}-${menu}`,
  cafe_id: cafe,
  menu_service_id: menu,
  station_id: station,
  food_version_id: id,
  is_listed: true,
  sort_order: 0,
  price: 10,
});
const catalog: Catalog = {
  cafes: [
    {
      id: "benson",
      name: "Marketplace",
      source_key: "marketplace-2",
      timezone: "America/Los_Angeles",
      source_url: "",
    },
    {
      id: "fresh",
      name: "Fresh Bytes",
      source_key: "fresh-bytes",
      timezone: "America/Los_Angeles",
      source_url: "",
    },
  ],
  stations: [
    {
      id: "spice",
      name: "Spice Market",
      cafe_id: "benson",
      source_key: "spice",
    },
    {
      id: "grill",
      name: "Global Grill",
      cafe_id: "benson",
      source_key: "grill",
    },
    {
      id: "fresh",
      name: "Fresh Bytes",
      cafe_id: "fresh",
      source_key: "fresh-bytes",
    },
  ],
  foods: ["rice", "curry", "dinner", "smoothie", "toast", "old"].map(food),
  services: [
    service("lunch"),
    {
      ...service("dinner", "benson", "Dinner"),
      starts_at: "2026-11-19T01:00:00Z",
      ends_at: "2026-11-19T04:30:00Z",
    },
    service("fresh-day", "fresh", "All Day"),
    { ...service("old"), service_date: "2026-11-17" },
  ],
  offerings: [
    offering("rice", "grill"),
    offering("curry", "spice"),
    offering("dinner", "grill", "dinner"),
    offering("smoothie", "fresh", "fresh-day", "fresh"),
    { ...offering("toast", "fresh", "fresh-day", "fresh"), sort_order: 1 },
    offering("old", "grill", "old"),
  ],
  images: [],
  links: [],
  components: [],
};
const review = (
  id: string,
  item: string,
  overrides: Partial<Review> = {},
): Review => ({
  id,
  user_id: "me",
  food_item_id: item,
  eating_id: null,
  stars: 5,
  comment: "Worth trying",
  eaten_at: "2026-11-18T19:00:00Z",
  meal_label: "Lunch",
  created_at: "2026-11-18T19:00:00Z",
  updated_at: "2026-11-18T19:00:00Z",
  display_name: "Bucky",
  karma: 0,
  upvotes: 0,
  downvotes: 0,
  score: 0,
  ...overrides,
});
const data: AppData = {
  submissions: [],
  logs: [],
  history: [],
  favorites: ["toast"],
  reviews: [],
  votes: {},
  profile: {
    display_name: "Bucky",
    avatar_id: "classic",
    goals: {},
    dietary: [],
    haptics: true,
  },
};

test("widget date and meal follow Santa Clara time, published lunch end, and daylight saving", () => {
  assert.equal(widgetMeal(catalog, new Date("2026-11-18T22:29:59Z")), "Lunch");
  assert.equal(widgetMeal(catalog, new Date("2026-11-18T22:30:00Z")), "Dinner");
  assert.equal(
    widgetMeal({ ...catalog, services: [] }, new Date("2026-07-19T00:00:00Z")),
    "Dinner",
  );
  const evening = buildWidgetSnapshot(
    catalog,
    data,
    null,
    new Date("2026-11-19T03:00:00Z"),
  );
  assert.equal(evening.date, "2026-11-18");
  assert.equal(evening.meal, "Dinner");
  const summer = buildWidgetSnapshot(
    catalog,
    data,
    null,
    new Date("2026-07-19T06:30:00Z"),
  );
  assert.equal(summer.date, "2026-07-18");
  assert.equal(summer.meal, "Dinner");
});

test("daily menus include only today's published offerings and retain tap context", () => {
  const snapshot = buildWidgetSnapshot(catalog, data, null, now);
  const lunchNames = snapshot.menus.Lunch.flatMap((station) =>
    station.items.map((item) => item.name),
  );
  assert.deepEqual(lunchNames.sort(), ["Curry", "Rice"]);
  const rice = snapshot.menus.Lunch.find(
    (station) => station.key === "global-grill",
  )!.items[0];
  assert.match(
    rice.url,
    /dish\/rice\?date=2026-11-18&meal=Lunch&offering=offer-rice-lunch$/,
  );
  assert.equal(snapshot.menuMessage, null);
  assert.ok(snapshot.menus.Lunch[0].items.length);
  assert.deepEqual(
    snapshot.menus.Dinner.flatMap((station) =>
      station.items.map((item) => item.id),
    ),
    ["dinner"],
  );
});

test("rotation advances once per half hour, preserves input, and handles empty arrays", () => {
  const input = ["a", "b", "c", "d"];
  const first = rotateWidgetItems(input, now);
  const next = rotateWidgetItems(input, new Date(+now + 30 * 60000));
  assert.equal(next[0], first[1]);
  assert.deepEqual(input, ["a", "b", "c", "d"]);
  assert.deepEqual(rotateWidgetItems([], now), []);
  const before = buildWidgetSnapshot(catalog, data, null, now).menus.Lunch;
  const after = buildWidgetSnapshot(
    catalog,
    data,
    null,
    new Date(+now + 30 * 60000),
  ).menus.Lunch;
  assert.notEqual(before[0].key, after[0].key);
});

test("missing dates and closures never recycle earlier dishes into today's menu", () => {
  const stale = buildWidgetSnapshot(
    catalog,
    data,
    null,
    new Date("2026-11-21T20:00:00Z"),
  );
  assert.ok(stale.menuMessage);
  assert.equal(
    [...stale.menus.Lunch, ...stale.menus.Dinner].flatMap(
      (entry) => entry.items,
    ).length,
    0,
  );
  assert.equal(
    stale.kitchens.flatMap((entry) => entry.rotatingItems).length,
    0,
  );
  const closed = buildWidgetSnapshot(
    {
      ...catalog,
      services: [
        ...catalog.services,
        {
          ...service("closed"),
          status: "closed",
          closure_message: "Holiday closure",
        },
      ],
    },
    data,
    null,
    now,
  );
  assert.equal(
    closed.menus.Lunch.find((station) => station.key === "global-grill")!
      .message,
    "Holiday closure",
  );
  assert.equal(
    closed.kitchens.find((kitchen) => kitchen.key === "global-grill")!
      .rotatingItems.length,
    0,
  );
});

test("Fresh Bytes is selectable and favorites use the latest own rating, not legacy bookmarks", () => {
  const snapshot = buildWidgetSnapshot(
    catalog,
    {
      ...data,
      reviews: [
        review("smoothie-old", "smoothie", {
          stars: 5,
          created_at: "2026-11-17T19:00:00Z",
        }),
        review("smoothie-new", "smoothie", { stars: 2 }),
        review("toast-own", "toast", { stars: 4 }),
        review("toast-other", "toast", { user_id: "someone", stars: 1 }),
      ],
    },
    "me",
    now,
  );
  const fresh = snapshot.kitchens.find((entry) => entry.key === "fresh-bytes")!;
  assert.equal(fresh.name, "Fresh Bytes");
  assert.deepEqual(
    fresh.favoriteItems.map((item) => item.id),
    ["toast"],
  );
  assert.equal(fresh.favoriteItems[0].personalRating, 4);
  assert.equal(fresh.favoritesMessage, null);
  const guest = buildWidgetSnapshot(catalog, data, null, now);
  const guestFresh = guest.kitchens.find(
    (entry) => entry.key === "fresh-bytes",
  )!;
  assert.match(guestFresh.favoritesMessage!, /Sign in/);
  assert.deepEqual(guestFresh.favoriteItems, []);
  assert.deepEqual(guestFresh.rotatingItems.map((item) => item.id).sort(), [
    "smoothie",
    "toast",
  ]);
});

test("menu and kitchen widgets honor dietary filters without falling back to nonmatching food", () => {
  const snapshot = buildWidgetSnapshot(
    catalog,
    { ...data, profile: { ...data.profile, dietary: ["Vegan"] } },
    "me",
    now,
  );
  assert.equal(
    snapshot.menus.Lunch.flatMap((station) => station.items).length,
    0,
  );
  assert.equal(
    snapshot.kitchens.flatMap((kitchen) => kitchen.rotatingItems).length,
    0,
  );
  assert.match(
    snapshot.kitchens.find((kitchen) => kitchen.key === "fresh-bytes")!
      .message!,
    /preferences/,
  );
});

test("review widgets show real written reviews, recent by date and weekly top by helpfulness", () => {
  const snapshot = buildWidgetSnapshot(
    catalog,
    {
      ...data,
      reviews: [
        review("recent", "rice", {
          created_at: "2026-11-18T19:30:00Z",
          score: 1,
        }),
        review("top", "curry", { score: 10, upvotes: 10 }),
        review("third", "toast", { score: 2 }),
        review("ancient", "rice", {
          created_at: "2026-11-01T19:00:00Z",
          score: 100,
        }),
        review("blank", "rice", { comment: "  ", score: 200 }),
        review("rating-only", "rice", { comment: null, score: 200 }),
        review("future", "rice", {
          created_at: "2026-11-19T19:00:00Z",
          score: 300,
        }),
        review("unknown", "missing", { score: 400 }),
      ],
    },
    "me",
    now,
  );
  assert.equal(snapshot.recentReviews[0].id, "recent");
  assert.equal(snapshot.topReviews[0].id, "top");
  assert.deepEqual(
    snapshot.topReviews.map((entry) => entry.id),
    ["top", "third", "recent"],
  );
  assert.match(snapshot.topReviews[0].url, /ratings\?reviewId=top$/);
  assert.deepEqual(
    snapshot.recentReviews.map((entry) => entry.id),
    ["recent", "top", "third", "ancient"],
  );
  assert.deepEqual(
    buildWidgetSnapshot(catalog, data, null, now).recentReviews,
    [],
  );
});

test("snapshot serializes without account data, credentials, or unsupported JSON values", () => {
  const snapshot = buildWidgetSnapshot(
    catalog,
    {
      ...data,
      reviews: [review("public", "rice", { user_id: "private-user-id" })],
    },
    "private-user-id",
    now,
  );
  const encoded = JSON.stringify(snapshot);
  assert.deepEqual(JSON.parse(encoded), snapshot);
  assert.equal(encoded.includes("private-user-id"), false);
  assert.equal(encoded.includes("user_id"), false);
});

test("verified Fresh Bytes holiday notices override published menus in widget snapshots", () => {
  const thanksgiving = {
    ...catalog,
    services: catalog.services.map((service) => ({
      ...service,
      service_date: "2026-11-26",
    })),
  };
  const snapshot = buildWidgetSnapshot(
    thanksgiving,
    data,
    null,
    new Date("2026-11-26T20:00:00Z"),
  );
  const fresh = snapshot.kitchens.find((entry) => entry.key === "fresh-bytes")!;
  assert.equal(fresh.message, "Closed for Thanksgiving break");
  assert.deepEqual(fresh.rotatingItems, []);
  assert.deepEqual(fresh.favoriteItems, []);
});
