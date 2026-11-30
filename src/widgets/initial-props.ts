import type { WidgetSnapshot } from "../lib/widget-data";

// The gallery registry evaluates module imports in a minimal runtime. Keep its
// initial payload independent of app selectors, storage, and native modules.
export const INITIAL_WIDGET_PROPS: WidgetSnapshot = {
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
