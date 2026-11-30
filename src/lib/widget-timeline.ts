import { buildWidgetSnapshot, type WidgetSnapshot } from "./widget-data";
import { CAMPUS_TZ } from "./domain";
import type { AppData, Catalog } from "./types";

export const WIDGET_ROTATION_MS = 30 * 60 * 1000;
export const WIDGET_HORIZON_MS = 24 * 60 * 60 * 1000;
export type WidgetTimelineSnapshot = WidgetSnapshot & { expired: boolean };

/** Schedule offline rotation and exact meal boundaries, then stop showing old data. */
export function widgetTimelineDates(catalog: Catalog, now: Date): Date[] {
  const start = now.getTime();
  const end = start + WIDGET_HORIZON_MS;
  const dates = new Set([start, end]);
  for (
    let time = Math.ceil((start + 1) / WIDGET_ROTATION_MS) * WIDGET_ROTATION_MS;
    time < end;
    time += WIDGET_ROTATION_MS
  )
    dates.add(time);
  for (const service of catalog.services) {
    for (const value of [service.starts_at, service.ends_at]) {
      if (!value) continue;
      const time = Date.parse(value);
      if (Number.isFinite(time) && time > start && time < end) dates.add(time);
    }
  }
  return [...dates].sort((a, b) => a - b).map((time) => new Date(time));
}

export function expiredWidgetSnapshot(
  snapshot: WidgetSnapshot,
): WidgetTimelineSnapshot {
  const message = "Open Bucky’s Bites to refresh.";
  return {
    ...snapshot,
    expired: true,
    date: "",
    dateLabel: "Open to refresh",
    menus: { Lunch: [], Dinner: [] },
    kitchens: snapshot.kitchens.map((kitchen) => ({
      ...kitchen,
      rotatingItems: [],
      favoriteItems: [],
      message,
      favoritesMessage: message,
    })),
    recentReviews: [],
    topReviews: [],
    menuMessage: message,
  };
}

export type WidgetTimelineEntry = {
  date: Date;
  props: WidgetTimelineSnapshot;
};

/** Build one entry at a time so foreground callers can yield between batches. */
export function* iterateWidgetTimeline(
  catalog: Catalog,
  data: AppData,
  userId: string | null,
  now = new Date(),
): Generator<WidgetTimelineEntry, void, unknown> {
  const dates = widgetTimelineDates(catalog, now);
  const generatedAt = now.toISOString();
  let initial: WidgetTimelineSnapshot | undefined;
  for (const date of dates.slice(0, -1)) {
    const props: WidgetTimelineSnapshot = {
      ...buildWidgetSnapshot(catalog, data, userId, date),
      // A future timeline entry is not a future network refresh.
      generatedAt,
      expired: false,
    };
    initial ??= props;
    yield { date, props };
  }
  yield {
    date: dates[dates.length - 1],
    props: expiredWidgetSnapshot(initial!),
  };
}

export function buildWidgetTimeline(
  catalog: Catalog,
  data: AppData,
  userId: string | null,
  now = new Date(),
): WidgetTimelineEntry[] {
  return [...iterateWidgetTimeline(catalog, data, userId, now)];
}

/** Each extension kind receives only the data its layout needs. */
export function splitWidgetSnapshot(snapshot: WidgetTimelineSnapshot) {
  const { schemaVersion, date, dateLabel, generatedAt, expired, meal } =
    snapshot;
  const shared = { schemaVersion, date, dateLabel, generatedAt, expired };
  return {
    daily: {
      ...shared,
      meal,
      menus: snapshot.menus,
      menuMessage: snapshot.menuMessage,
    },
    kitchen: {
      ...shared,
      meal,
      kitchens: snapshot.kitchens,
      menuMessage: snapshot.menuMessage,
    },
    reviews: {
      ...shared,
      savedLabel: Number.isFinite(Date.parse(generatedAt))
        ? `Saved ${new Intl.DateTimeFormat("en-US", {
            timeZone: CAMPUS_TZ,
            month: "short",
            day: "numeric",
          }).format(new Date(generatedAt))}`
        : "",
      recentReviews: snapshot.recentReviews,
      topReviews: snapshot.topReviews,
    },
  };
}
