import assert from "node:assert/strict";
import test from "node:test";
import {
  HOME_WIDGETS,
  defaultHomeLayout,
  normalizeHomeLayout,
  moveHomeWidget,
  toggleHomeWidget,
} from "../src/lib/home-layout";
import { normalizePreferences } from "../src/lib/preferences";

test("home layouts repair malformed, duplicated, unknown and older widget entries", () => {
  for (const value of [
    null,
    undefined,
    8,
    "bad",
    {},
    [null, false, {}, { id: "removed" }],
  ])
    assert.deepEqual(normalizeHomeLayout(value), defaultHomeLayout());
  const value = [
    { id: "nutrition", enabled: true },
    { id: "review", enabled: false },
    { id: "review", enabled: true },
    { id: "specials", enabled: "no" },
  ];
  const layout = normalizeHomeLayout(value);
  assert.deepEqual(layout.slice(0, 3), [
    { id: "nutrition", enabled: true },
    { id: "review", enabled: false },
    { id: "specials", enabled: true },
  ]);
  assert.equal(layout.length, HOME_WIDGETS.length);
  assert.equal(new Set(layout.map((x) => x.id)).size, HOME_WIDGETS.length);
  assert.deepEqual(
    normalizeHomeLayout(JSON.parse(JSON.stringify(layout))),
    layout,
  );
});

test("all-hidden homepages survive reload and restoring defaults creates an independent layout", () => {
  const hidden = defaultHomeLayout().map((widget) => ({
    ...widget,
    enabled: false,
  }));
  assert.deepEqual(
    normalizeHomeLayout(JSON.parse(JSON.stringify(hidden))),
    hidden,
  );
  const restored = defaultHomeLayout();
  restored[0].enabled = false;
  assert.equal(defaultHomeLayout()[0].enabled, true);
  assert.equal(
    toggleHomeWidget(hidden, "nutrition").filter((x) => x.enabled).length,
    1,
  );
});

test("reordering skips hidden widgets and cannot wrap or mutate a saved layout", () => {
  const original = toggleHomeWidget(defaultHomeLayout(), "specials");
  const snapshot = JSON.stringify(original);
  const next = moveHomeWidget(original, "campus", -1);
  assert.deepEqual(
    next.filter((x) => x.enabled).map((x) => x.id),
    ["campus", "review", "pick", "unrated"],
  );
  assert.deepEqual(moveHomeWidget(next, "campus", -1), next);
  assert.deepEqual(moveHomeWidget(next, "unrated", 1), next);
  assert.deepEqual(moveHomeWidget(next, "specials", -1), next);
  assert.equal(JSON.stringify(original), snapshot);
  assert.deepEqual(moveHomeWidget(next, "campus", 1), original);
});

test("profile hydration sanitizes corrupt preference types and keeps explicit empty preferences", () => {
  for (const value of [null, "bad", [], 5]) {
    const result = normalizePreferences(value);
    assert.deepEqual(result.dietary, []);
    assert.deepEqual(result.home_layout, defaultHomeLayout());
    assert.equal(result.haptics, true);
  }
  const result = normalizePreferences({
    dietary: ["Vegan", "Vegan", null, "bogus"],
    haptics: "false",
    starred_kitchens: ["fire", false, "fire", ""],
    goals_initialized: true,
    goals: {
      protein_g: 100,
      calories_kcal: Infinity,
      sugar_g: -5,
      sodium_mg: "2000",
      unknown: 12,
    },
  });
  assert.deepEqual(result.dietary, ["Vegan"]);
  assert.deepEqual(result.starred_kitchens, ["fire"]);
  assert.deepEqual(result.goals, { protein_g: 100 });
  assert.deepEqual(
    normalizePreferences({
      goals: {},
      goals_initialized: true,
      starred_kitchens: [],
      haptics: false,
    }).goals,
    {},
  );
  assert.deepEqual(
    normalizePreferences({ starred_kitchens: [] }).starred_kitchens,
    [],
  );
  assert.equal(normalizePreferences({ haptics: false }).haptics, false);
});
