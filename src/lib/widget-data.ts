import { CAMPUS_TZ, campusDate, currentMeal, displayName } from "./domain";
import { dailyStationMenus, latestPersonalReviews } from "./home";
import { cafeClosure, withCafeClosures } from "./cafe-closures";
import { hasReviewText, matchesDietary, reviewFeed } from "./discovery";
import { browsingCatalog, serviceMatchesMeal } from "./menu";
import { preferredOfferings } from "./menu-variants";
import { kitchenKey, kitchenName } from "./theme";
import type { AppData, Catalog, Food, Offering } from "./types";

export type WidgetMeal = "Lunch" | "Dinner";
export type WidgetDish = {
  id: string;
  foodItemId: string;
  name: string;
  url: string;
  calories: number | null;
  protein: number | null;
  price: number | null;
  personalRating: number | null;
};
export type WidgetStation = {
  key: string;
  name: string;
  url: string;
  items: WidgetDish[];
  message: string | null;
};
export type WidgetKitchen = {
  key: string;
  name: string;
  url: string;
  rotatingItems: WidgetDish[];
  favoriteItems: WidgetDish[];
  message: string | null;
  favoritesMessage: string | null;
};
export type WidgetReview = {
  id: string;
  foodName: string;
  author: string;
  stars: number;
  comment: string;
  score: number;
  createdAt: string;
  url: string;
};
/** JSON-only payload shared with the native widget extension. No account identifiers. */
export type WidgetSnapshot = {
  schemaVersion: 1;
  date: string;
  dateLabel: string;
  generatedAt: string;
  meal: WidgetMeal;
  menus: Record<WidgetMeal, WidgetStation[]>;
  kitchens: WidgetKitchen[];
  recentReviews: WidgetReview[];
  topReviews: WidgetReview[];
  menuMessage: string | null;
};

export const EMPTY_WIDGET_SNAPSHOT: WidgetSnapshot = {
  schemaVersion: 1,
  date: "",
  dateLabel: "Bucky’s Bites",
  generatedAt: "",
  meal: "Lunch",
  menus: { Lunch: [], Dinner: [] },
  kitchens: [],
  recentReviews: [],
  topReviews: [],
  menuMessage: "Open Bucky’s Bites to load today’s menu.",
};

const ROTATION_MS = 30 * 60 * 1000;
const MAX_KITCHEN_ITEMS = 6;
const MAX_REVIEWS = 4;

/** Rotation follows absolute time, so DST repeats do not repeat the same slot. */
export function rotateWidgetItems<T>(items: readonly T[], now: Date): T[] {
  if (!items.length) return [];
  const offset = Math.floor(now.getTime() / ROTATION_MS) % items.length;
  return [...items.slice(offset), ...items.slice(0, offset)];
}

/** Show dinner after published lunch ends, or at 5 PM when hours are absent. */
export function widgetMeal(catalog: Catalog, now: Date): WidgetMeal {
  if (currentMeal(now) === "Dinner") return "Dinner";
  const today = campusDate(now);
  const lunchEnds = catalog.services
    .filter(
      (service) =>
        service.service_date === today &&
        service.status === "published" &&
        !cafeClosure(catalog, service.cafe_id, today) &&
        ["Lunch", "Brunch"].includes(service.name) &&
        service.ends_at &&
        Number.isFinite(Date.parse(service.ends_at)),
    )
    .map((service) => Date.parse(service.ends_at!));
  return lunchEnds.length && now.getTime() >= Math.max(...lunchEnds)
    ? "Dinner"
    : "Lunch";
}

function appURL(path: string, params: Record<string, string> = {}) {
  const query = Object.entries(params)
    .map(
      ([key, value]) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(value)}`,
    )
    .join("&");
  return `buckysbites://${path}${query ? `?${query}` : ""}`;
}

function dishPayload(
  food: Food,
  offering: Offering | undefined,
  date: string,
  meal: WidgetMeal,
  ownRatings: ReadonlyMap<string, number>,
): WidgetDish {
  return {
    id: food.id,
    foodItemId: food.food_item_id,
    name: displayName(food.name),
    url: appURL(`dish/${encodeURIComponent(food.id)}`, {
      date,
      meal,
      ...(offering ? { offering: offering.id } : {}),
    }),
    calories: food.calories_kcal,
    protein: food.protein_g,
    price: offering?.price ?? null,
    personalRating: ownRatings.get(food.food_item_id) ?? null,
  };
}

function widgetKitchens(
  catalog: Catalog,
  data: AppData,
  userId: string | null,
  now: Date,
  meal: WidgetMeal,
  ownRatings: ReadonlyMap<string, number>,
): WidgetKitchen[] {
  const date = campusDate(now);
  const available = browsingCatalog(catalog);
  const foods = new Map(catalog.foods.map((food) => [food.id, food]));
  const dated = catalog.services.filter(
    (service) => service.service_date === date,
  );
  const closed = new Map(
    dated
      .filter((service) => service.status === "closed")
      .map((s) => [s.cafe_id, s]),
  );
  const published = new Map(
    dated
      .filter(
        (service) =>
          service.status === "published" && !closed.has(service.cafe_id),
      )
      .map((service) => [service.id, service]),
  );
  const grouped = new Map<string, typeof available.stations>();
  for (const station of available.stations) {
    // All Fresh Bytes sections belong to one selectable café widget.
    const cafe = catalog.cafes.find((entry) => entry.id === station.cafe_id);
    const key =
      cafe?.source_key === "fresh-bytes"
        ? "fresh-bytes"
        : kitchenKey(station.name);
    grouped.set(key, [...(grouped.get(key) ?? []), station]);
  }
  // A café without stations still needs an honest empty state in the picker.
  const freshBytes = catalog.cafes.find(
    (cafe) => cafe.source_key === "fresh-bytes",
  );
  if (freshBytes && !grouped.has("fresh-bytes")) grouped.set("fresh-bytes", []);
  const latestOwn = new Map(
    latestPersonalReviews(
      data.reviews.filter((review) => Date.parse(review.created_at) <= +now),
      userId,
    ).map((review) => [review.food_item_id, review]),
  );
  return [...grouped]
    .map(([key, stations]) => {
      const cafeId =
        key === "fresh-bytes" ? freshBytes?.id : stations[0]?.cafe_id;
      const stationIds = new Set(stations.map((station) => station.id));
      const belongs = (offering: Offering) =>
        key === "fresh-bytes"
          ? offering.cafe_id === cafeId
          : stationIds.has(offering.station_id ?? "");
      const listed = catalog.offerings.filter((offering) => {
        const service = published.get(offering.menu_service_id);
        return (
          offering.is_listed &&
          belongs(offering) &&
          service &&
          serviceMatchesMeal(service, meal)
        );
      });
      const preferred = preferredOfferings(
        catalog,
        listed,
        data.profile.dietary,
      );
      // Preserve stationless Fresh Bytes offerings, which preferredOfferings returns unchanged.
      const entries = preferred
        .flatMap((offering) => {
          const food = foods.get(offering.food_version_id);
          return food && matchesDietary(food, data.profile.dietary)
            ? [{ food, offering }]
            : [];
        })
        .sort(
          (a, b) =>
            Number(Boolean(b.offering.is_special)) -
              Number(Boolean(a.offering.is_special)) ||
            a.offering.sort_order - b.offering.sort_order ||
            a.food.name.localeCompare(b.food.name),
        );
      const unique = entries.filter(
        (entry, index) =>
          entries.findIndex(
            (other) => other.food.food_item_id === entry.food.food_item_id,
          ) === index,
      );
      const favorites = unique
        .filter(
          ({ food }) => (latestOwn.get(food.food_item_id)?.stars ?? 0) >= 4,
        )
        .sort(
          (a, b) =>
            (ownRatings.get(b.food.food_item_id) ?? 0) -
              (ownRatings.get(a.food.food_item_id) ?? 0) ||
            a.food.name.localeCompare(b.food.name),
        );
      const closure = cafeId ? closed.get(cafeId) : undefined;
      const message = closure
        ? closure.closure_message || "Closed today"
        : listed.length && !unique.length
          ? "No dishes match your preferences."
          : !unique.length
            ? `No ${meal.toLowerCase()} menu published today.`
            : null;
      return {
        key,
        name:
          key === "fresh-bytes"
            ? "Fresh Bytes"
            : kitchenName(stations[0]?.name ?? key),
        url: appURL(`kitchen/${encodeURIComponent(key)}`, {
          meal,
          ...(cafeId ? { cafe: cafeId } : {}),
        }),
        rotatingItems: rotateWidgetItems(unique, now)
          .slice(0, MAX_KITCHEN_ITEMS)
          .map(({ food, offering }) =>
            dishPayload(food, offering, date, meal, ownRatings),
          ),
        favoriteItems: favorites
          .slice(0, MAX_KITCHEN_ITEMS)
          .map(({ food, offering }) =>
            dishPayload(food, offering, date, meal, ownRatings),
          ),
        message,
        favoritesMessage:
          message ??
          (favorites.length
            ? null
            : userId
              ? "No favorites on this menu. Rate dishes 4 or 5 stars to add favorites."
              : "Sign in and rate your favorite dishes in Bucky’s Bites."),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function buildWidgetSnapshot(
  sourceCatalog: Catalog,
  data: AppData,
  userId: string | null,
  now = new Date(),
): WidgetSnapshot {
  const catalog = withCafeClosures(sourceCatalog);
  const date = campusDate(now);
  const meal = widgetMeal(catalog, now);
  const eligibleReviews = data.reviews.filter(
    (review) => Date.parse(review.created_at) <= +now,
  );
  const ownRatings = new Map(
    latestPersonalReviews(eligibleReviews, userId).map((review) => [
      review.food_item_id,
      review.stars,
    ]),
  );
  const offerings = new Map(
    catalog.offerings.map((offering) => [offering.id, offering]),
  );
  const menus = Object.fromEntries(
    (["Lunch", "Dinner"] as const).map((period) => [
      period,
      (() => {
        const stations = dailyStationMenus(
          catalog,
          date,
          period,
          data.profile.dietary,
        );
        const populated = stations.filter((station) => station.options.length);
        const empty = stations.filter((station) => !station.options.length);
        return [
          ...rotateWidgetItems(populated, now),
          ...rotateWidgetItems(empty, now),
        ];
      })().map((station) => ({
        key: station.key,
        name: station.name,
        url: appURL(`kitchen/${encodeURIComponent(station.key)}`, {
          meal: period,
          ...(station.cafe ? { cafe: station.cafe } : {}),
        }),
        items: station.options
          .slice(0, MAX_KITCHEN_ITEMS)
          .map(({ food, offeringId }) =>
            dishPayload(
              food,
              offerings.get(offeringId),
              date,
              period,
              ownRatings,
            ),
          ),
        message: station.message,
      })),
    ]),
  ) as Record<WidgetMeal, WidgetStation[]>;
  const newestFoods = new Map<string, Food>();
  for (const food of catalog.foods) {
    const previous = newestFoods.get(food.food_item_id);
    if (!previous || previous.captured_at < food.captured_at)
      newestFoods.set(food.food_item_id, food);
  }
  const reviews = eligibleReviews.filter((review) => {
    const food = newestFoods.get(review.food_item_id);
    return (
      food &&
      hasReviewText(review) &&
      matchesDietary(food, data.profile.dietary)
    );
  });
  const reviewRows = (mode: "New" | "Top") =>
    reviewFeed({
      reviews,
      mode,
      period: "Week",
      now,
      catalog,
      interests: data,
      userId,
    })
      .slice(0, MAX_REVIEWS)
      .map((review) => ({
        id: review.id,
        foodName: displayName(newestFoods.get(review.food_item_id)!.name),
        author: review.display_name || "Student",
        stars: review.stars,
        comment: review.comment!.trim(),
        score: review.score,
        createdAt: review.created_at,
        url: appURL("ratings", { reviewId: review.id }),
      }));
  const stations = [...menus.Lunch, ...menus.Dinner];
  const messages = [...new Set(stations.map((station) => station.message))];
  const menuMessage = stations.some((station) => station.items.length)
    ? null
    : messages.length === 1 && messages[0] && messages[0] !== "No menu listed."
      ? messages[0]
      : "No menu published for today. Open Bucky’s Bites to refresh.";
  return {
    schemaVersion: 1,
    date,
    dateLabel: new Intl.DateTimeFormat("en-US", {
      timeZone: CAMPUS_TZ,
      weekday: "short",
      month: "short",
      day: "numeric",
    }).format(now),
    generatedAt: now.toISOString(),
    meal,
    menus,
    kitchens: widgetKitchens(catalog, data, userId, now, meal, ownRatings),
    recentReviews: reviewRows("New"),
    topReviews: reviewRows("Top"),
    menuMessage,
  };
}
