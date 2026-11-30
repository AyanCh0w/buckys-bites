import test from "node:test";
import assert from "node:assert/strict";
import {
  buildWidgetTimeline,
  expiredWidgetSnapshot,
  splitWidgetSnapshot,
  widgetTimelineDates,
  WIDGET_HORIZON_MS,
  WIDGET_ROTATION_MS,
} from "../src/lib/widget-timeline";
import type { AppData, Catalog, Food, Review, Service } from "../src/lib/types";

const now = new Date("2026-11-18T20:07:13Z");
const lunchEnd = "2026-11-18T22:17:00Z";
const lunch: Service = {
  id: "lunch",
  cafe_id: "benson",
  name: "Lunch",
  service_date: "2026-11-18",
  status: "published",
  starts_at: "2026-11-18T19:00:00Z",
  ends_at: lunchEnd,
  last_successful_sync_at: now.toISOString(),
};
const dinner: Service = {
  ...lunch,
  id: "dinner",
  name: "Dinner",
  starts_at: "2026-11-19T01:00:00Z",
  ends_at: "2026-11-19T04:30:00Z",
};
const food: Food = {
  id: "test-food-version",
  food_item_id: "test-food-item",
  name: "Coconut curry",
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
};
const catalog: Catalog = {
  cafes: [
    {
      id: "benson",
      name: "Marketplace",
      source_key: "marketplace-2",
      timezone: "America/Los_Angeles",
      source_url: "",
    },
  ],
  stations: [
    {
      id: "spice",
      name: "Spice Market",
      cafe_id: "benson",
      source_key: "spice-market",
    },
  ],
  foods: [food],
  services: [lunch, dinner],
  offerings: [lunch, dinner].map((service) => ({
    id: `offer-${service.id}`,
    cafe_id: "benson",
    menu_service_id: service.id,
    station_id: "spice",
    food_version_id: food.id,
    is_listed: true,
    sort_order: 0,
    price: 10,
  })),
  images: [],
  components: [],
  links: [],
};
const userId = "private-widget-account-id";
const review: Review = {
  id: "public-review-id",
  user_id: userId,
  food_item_id: food.food_item_id,
  eating_id: "private-eating-id",
  stars: 5,
  comment: "Excellent coconut curry.",
  eaten_at: "2026-11-18T19:00:00Z",
  meal_label: "Lunch",
  created_at: "2026-11-18T19:30:00Z",
  updated_at: "2026-11-18T19:30:00Z",
  display_name: "Campus diner",
  karma: 0,
  upvotes: 2,
  downvotes: 0,
  score: 2,
};
const data: AppData = {
  submissions: [],
  logs: [],
  history: [],
  favorites: [food.food_item_id],
  reviews: [review],
  votes: {},
  profile: {
    display_name: "Private profile name",
    avatar_id: "classic",
    goals: {},
    dietary: [],
    haptics: true,
  },
};

test("timeline starts immediately, schedules next half hour and exact meal boundaries once, and ends after 24 hours", () => {
  const dates = widgetTimelineDates(
    {
      ...catalog,
      services: [
        ...catalog.services,
        { ...lunch, id: "duplicate-end" },
        { ...lunch, id: "invalid", starts_at: "invalid", ends_at: null },
        {
          ...lunch,
          id: "outside-window",
          starts_at: "2026-11-20T19:00:00Z",
          ends_at: "2026-11-20T20:00:00Z",
        },
      ],
    },
    now,
  );
  const timestamps = dates.map(Number);
  assert.equal(timestamps[0], +now);
  assert.equal(dates[1].toISOString(), "2026-11-18T20:30:00.000Z");
  assert.equal(timestamps.at(-1), +now + WIDGET_HORIZON_MS);
  assert.equal(new Set(timestamps).size, timestamps.length);
  assert.ok(
    timestamps.every(
      (time, index) => index === 0 || time > timestamps[index - 1],
    ),
  );
  assert.ok(timestamps.includes(Date.parse(lunchEnd)));
  assert.ok(timestamps.includes(Date.parse(dinner.starts_at!)));
  assert.ok(timestamps.includes(Date.parse(dinner.ends_at!)));
  assert.ok(
    timestamps.every(
      (time) =>
        Number.isFinite(time) &&
        +now <= time &&
        time <= +now + WIDGET_HORIZON_MS,
    ),
  );
  for (
    let time = Date.parse("2026-11-18T20:30:00Z");
    time < +now + WIDGET_HORIZON_MS;
    time += WIDGET_ROTATION_MS
  )
    assert.ok(timestamps.includes(time));
});

test("a refresh precisely on a rotation boundary does not duplicate the first entry", () => {
  const aligned = new Date("2026-11-18T20:30:00Z");
  const dates = widgetTimelineDates(catalog, aligned);
  assert.equal(+dates[0], +aligned);
  assert.equal(+dates[1], +aligned + WIDGET_ROTATION_MS);
  assert.equal(new Set(dates.map(Number)).size, dates.length);
});

test("future timeline entries change meal and campus date but keep the actual refresh timestamp", () => {
  const timeline = buildWidgetTimeline(catalog, data, userId, now);
  assert.equal(timeline[0].props.meal, "Lunch");
  const transition = timeline.find(
    (entry) => +entry.date === Date.parse(lunchEnd),
  )!;
  assert.equal(transition.props.meal, "Dinner");
  const midnight = timeline.find(
    (entry) => entry.date.toISOString() === "2026-11-19T08:00:00.000Z",
  )!;
  assert.equal(midnight.props.date, "2026-11-19");
  assert.equal(
    midnight.props.menus.Lunch.flatMap((station) => station.items).length,
    0,
  );
  assert.ok(
    timeline.every((entry) => entry.props.generatedAt === now.toISOString()),
  );
  assert.ok(
    timeline.slice(0, -1).every((entry) => entry.props.expired === false),
  );
});

test("terminal expiration clears every menu, favorite, and review while preserving kitchen selection", () => {
  const timeline = buildWidgetTimeline(catalog, data, userId, now);
  const initial = timeline[0].props;
  const terminal = timeline.at(-1)!;
  assert.ok(initial.menus.Lunch.some((station) => station.items.length));
  assert.ok(initial.kitchens.some((kitchen) => kitchen.favoriteItems.length));
  assert.ok(initial.recentReviews.length);
  assert.ok(initial.topReviews.length);
  assert.equal(+terminal.date, +now + WIDGET_HORIZON_MS);
  assert.equal(terminal.props.expired, true);
  assert.equal(terminal.props.date, "");
  assert.equal(terminal.props.dateLabel, "Open to refresh");
  assert.deepEqual(terminal.props.menus, { Lunch: [], Dinner: [] });
  assert.deepEqual(terminal.props.recentReviews, []);
  assert.deepEqual(terminal.props.topReviews, []);
  assert.deepEqual(
    terminal.props.kitchens.map((kitchen) => kitchen.key),
    initial.kitchens.map((kitchen) => kitchen.key),
  );
  for (const kitchen of terminal.props.kitchens) {
    assert.deepEqual(kitchen.rotatingItems, []);
    assert.deepEqual(kitchen.favoriteItems, []);
    assert.match(kitchen.message!, /refresh/);
    assert.match(kitchen.favoritesMessage!, /refresh/);
  }
  assert.match(terminal.props.menuMessage!, /refresh/);
  assert.ok(!JSON.stringify(terminal.props).includes(food.name));
  assert.ok(!JSON.stringify(terminal.props).includes(review.comment!));
  // Expiration creates new arrays and objects; the initial usable entry remains intact.
  const independent = expiredWidgetSnapshot(initial);
  assert.notEqual(independent.kitchens, initial.kitchens);
  assert.ok(initial.kitchens.some((kitchen) => kitchen.rotatingItems.length));
});

test("each widget receives only its content and all payloads exclude account identifiers", () => {
  const initial = buildWidgetTimeline(catalog, data, userId, now)[0].props;
  const split = splitWidgetSnapshot(initial);
  assert.deepEqual(
    Object.keys(split.daily).sort(),
    [
      "schemaVersion",
      "date",
      "dateLabel",
      "generatedAt",
      "expired",
      "meal",
      "menus",
      "menuMessage",
    ].sort(),
  );
  assert.deepEqual(
    Object.keys(split.kitchen).sort(),
    [
      "schemaVersion",
      "date",
      "dateLabel",
      "generatedAt",
      "expired",
      "meal",
      "kitchens",
      "menuMessage",
    ].sort(),
  );
  assert.deepEqual(
    Object.keys(split.reviews).sort(),
    [
      "schemaVersion",
      "date",
      "dateLabel",
      "generatedAt",
      "expired",
      "savedLabel",
      "recentReviews",
      "topReviews",
    ].sort(),
  );
  assert.deepEqual(split.daily.menus, initial.menus);
  assert.deepEqual(split.kitchen.kitchens, initial.kitchens);
  assert.deepEqual(split.reviews.recentReviews, initial.recentReviews);
  assert.deepEqual(split.reviews.topReviews, initial.topReviews);
  assert.equal(split.reviews.savedLabel, "Saved Nov 18");
  for (const payload of Object.values(split)) {
    const encoded = JSON.stringify(payload);
    assert.deepEqual(JSON.parse(encoded), payload);
    assert.ok(!encoded.includes(userId));
    assert.ok(!encoded.includes(review.eating_id!));
    assert.ok(!encoded.includes(data.profile.display_name));
    assert.ok(!encoded.includes("user_id"));
  }
  assert.ok(!JSON.stringify(split.daily).includes(review.comment!));
  assert.ok(!JSON.stringify(split.kitchen).includes(review.comment!));
  assert.ok(!JSON.stringify(split.reviews).includes("offer-lunch"));
});
