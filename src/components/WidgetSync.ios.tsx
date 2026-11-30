import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { requireOptionalNativeModule } from "expo";
import { useApp } from "../state/AppProvider";
import { buildWidgetSnapshot } from "../lib/widget-data";
import {
  expiredWidgetSnapshot,
  iterateWidgetTimeline,
  splitWidgetSnapshot,
  widgetTimelineDates,
} from "../lib/widget-timeline";

type WidgetModules = {
  daily: typeof import("../widgets/DailyMenuWidget").default;
  kitchen: typeof import("../widgets/KitchenWidget").default;
  reviews: typeof import("../widgets/ReviewsWidget").default;
};

function loadWidgets(): WidgetModules | null {
  // Expo Go and older development builds must still be able to open the app.
  if (!requireOptionalNativeModule("ExpoWidgets")) return null;
  return {
    daily: require("../widgets/DailyMenuWidget").default,
    kitchen: require("../widgets/KitchenWidget").default,
    reviews: require("../widgets/ReviewsWidget").default,
  };
}

export default function WidgetSync() {
  const {
    liveCatalog: catalog,
    data,
    userId,
    ready,
    refresh,
    refreshAccount,
  } = useApp();
  const current = useRef({
    catalog,
    data,
    userId,
    ready,
    refresh,
    refreshAccount,
  });
  current.current = { catalog, data, userId, ready, refresh, refreshAccount };
  const publish = useRef<(() => void) | null>(null);

  useEffect(() => {
    let widgets: WidgetModules | null;
    try {
      widgets = loadWidgets();
    } catch (error) {
      if (__DEV__)
        console.warn("Couldn’t initialize home screen widgets.", error);
      return;
    }
    if (!widgets) return;
    let revision = 0;
    let scheduled: ReturnType<typeof setTimeout> | undefined;
    type Entry = { date: Date; parts: ReturnType<typeof splitWidgetSnapshot> };
    const write = (entries: Entry[]) => {
      widgets.daily.updateTimeline(
        entries.map(({ date, parts }) => ({ date, props: parts.daily })),
      );
      widgets.kitchen.updateTimeline(
        entries.map(({ date, parts }) => ({ date, props: parts.kitchen })),
      );
      widgets.reviews.updateTimeline(
        entries.map(({ date, parts }) => ({ date, props: parts.reviews })),
      );
    };
    const update = () => {
      const request = ++revision;
      clearTimeout(scheduled);
      const state = current.current;
      if (!state.ready) return;
      const now = new Date();
      try {
        const snapshot = buildWidgetSnapshot(
          state.catalog,
          state.data,
          state.userId,
          now,
        );
        // Replace account-specific content immediately. Even if preparing the
        // longer schedule fails, this short schedule still expires safely.
        write([
          {
            date: now,
            parts: splitWidgetSnapshot({ ...snapshot, expired: false }),
          },
          {
            date: widgetTimelineDates(state.catalog, now)[1],
            parts: splitWidgetSnapshot(expiredWidgetSnapshot(snapshot)),
          },
        ]);
        widgets.kitchen.setConfigurationParameterEnum(
          "kitchenKey",
          snapshot.kitchens.map((kitchen) => ({
            name: kitchen.name,
            value: kitchen.key.replace(/-/g, "_"),
          })),
        );
        const prepare = async () => {
          const entries: Entry[] = [];
          for (const { date, props } of iterateWidgetTimeline(
            state.catalog,
            state.data,
            state.userId,
            now,
          )) {
            if (request !== revision) return;
            entries.push({ date, parts: splitWidgetSnapshot(props) });
            // Yield between small batches so a full day's menu doesn't block
            // scrolling, navigation, or a newer account/preference change.
            if (entries.length % 4 === 0)
              await new Promise<void>((resolve) => setTimeout(resolve, 0));
          }
          if (request === revision) write(entries);
        };
        scheduled = setTimeout(() => {
          void prepare().catch((error) => {
            if (__DEV__ && request === revision)
              console.warn("Couldn’t schedule home screen widgets.", error);
          });
        }, 250);
      } catch (error) {
        if (__DEV__)
          console.warn("Couldn’t refresh home screen widgets.", error);
      }
    };
    publish.current = update;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      update();
      // Refresh on same-day returns too, so the recent-review feed is current.
      void current.current.refresh();
      void current.current.refreshAccount().catch(() => {});
    });
    const timer = setInterval(
      () => {
        if (AppState.currentState === "active") update();
      },
      30 * 60 * 1000,
    );
    return () => {
      revision++;
      clearTimeout(scheduled);
      subscription.remove();
      clearInterval(timer);
      publish.current = null;
    };
  }, []);

  useEffect(() => {
    // Replaces personal picks immediately after sign-out or an account switch.
    publish.current?.();
  }, [catalog, data.reviews, data.profile.dietary, userId, ready]);
  return null;
}
