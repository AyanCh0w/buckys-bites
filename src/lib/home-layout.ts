/** Stable IDs keep saved layouts independent of display labels. */
export const HOME_WIDGETS = [
  {
    id: "review",
    title: "Featured Review",
    description: "What other Broncos are saying.",
    art: "icons/leave-a-review",
    enabled: true,
  },
  {
    id: "specials",
    title: "Today’s Specials",
    description: "The day’s rotating Benson dishes.",
    art: "icons/bucky-chef",
    enabled: true,
  },
  {
    id: "campus",
    title: "Around Campus",
    description: "A bite from your campus cafés.",
    art: "icons/drinks",
    enabled: true,
  },
  {
    id: "pick",
    title: "Today’s Pick",
    description: "A dish you love, on today’s menu.",
    art: "icons/favorites",
    enabled: true,
  },
  {
    id: "unrated",
    title: "Dishes You Haven’t Rated",
    description: "Something new to try and review.",
    art: "ratings/bucky-5-star",
    enabled: true,
  },
  {
    id: "nutrition",
    title: "Today’s Nutrition",
    description: "Your daily energy and nutrients at a glance.",
    art: "icons/calories",
    enabled: false,
  },
  {
    id: "add",
    title: "Quick Add",
    description: "Find your next bite and log it.",
    art: "icons/meal-logged",
    enabled: false,
  },
] as const;

export type HomeWidgetId = (typeof HOME_WIDGETS)[number]["id"];
export type HomeLayout = { id: HomeWidgetId; enabled: boolean }[];

export function defaultHomeLayout(): HomeLayout {
  return HOME_WIDGETS.map(({ id, enabled }) => ({ id, enabled }));
}

/** Repair old/corrupt preferences without discarding valid order or hidden states. */
export function normalizeHomeLayout(value: unknown): HomeLayout {
  if (!Array.isArray(value)) return defaultHomeLayout();
  const layout: HomeLayout = [];
  const seen = new Set<string>();
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const widget = HOME_WIDGETS.find((widget) => widget.id === entry.id);
    if (!widget || seen.has(widget.id)) continue;
    seen.add(widget.id);
    layout.push({
      id: widget.id,
      enabled:
        typeof entry.enabled === "boolean" ? entry.enabled : widget.enabled,
    });
  }
  // A partially migrated layout gets new widgets, preserving the user's choices.
  for (const widget of HOME_WIDGETS) {
    if (!seen.has(widget.id))
      layout.push({ id: widget.id, enabled: widget.enabled });
  }
  return layout;
}

export function moveHomeWidget(
  layout: HomeLayout,
  id: HomeWidgetId,
  direction: -1 | 1,
): HomeLayout {
  const next = normalizeHomeLayout(layout);
  const visible = next.filter((widget) => widget.enabled);
  const position = visible.findIndex((widget) => widget.id === id);
  const target = visible[position + direction];
  if (position < 0 || !target) return next;
  const from = next.findIndex((widget) => widget.id === id);
  const to = next.findIndex((widget) => widget.id === target.id);
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

export function toggleHomeWidget(
  layout: HomeLayout,
  id: HomeWidgetId,
): HomeLayout {
  return normalizeHomeLayout(layout).map((widget) =>
    widget.id === id ? { ...widget, enabled: !widget.enabled } : widget,
  );
}
