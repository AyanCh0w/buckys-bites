#!/usr/bin/env node
// Exercise the serialized layouts in Expo's isolated widget runtime. This checks
// native tree construction and behavior, not pixel layout or WidgetKit scheduling.
import assert from "node:assert/strict";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import vm from "node:vm";

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const checkDirectory = path.join(projectRoot, ".expo/widget-check");
const registryPath = path.join(checkDirectory, "registry.json");
const runtimePath = path.join(checkDirectory, "runtime.bundle");
const app = JSON.parse(
  await readFile(path.join(projectRoot, "app.json"), "utf8"),
);
const plugin = app.expo.plugins.find(
  (entry) => Array.isArray(entry) && entry[0] === "expo-widgets",
);
assert.ok(
  plugin?.[1]?.widgets?.length,
  "Configure expo-widgets in app.json first.",
);

if (process.argv.includes("--build")) {
  await mkdir(checkDirectory, { recursive: true });
  const configPath = path.join(checkDirectory, "registry.config.json");
  await writeFile(
    configPath,
    JSON.stringify({
      widgets: plugin[1].widgets.map(({ name, ios }) => ({
        name,
        initialLayout: ios.initialLayout,
      })),
    }),
  );
  for (const [script, output, extra] of [
    ["build-layout-registry.mjs", registryPath, [configPath]],
    ["build-bundle.mjs", runtimePath, []],
  ]) {
    const result = spawnSync(
      process.execPath,
      [
        path.join(projectRoot, "node_modules/expo-widgets/scripts", script),
        projectRoot,
        "ios",
        output,
        ...extra,
      ],
      { cwd: projectRoot, stdio: "inherit" },
    );
    if (result.error) throw result.error;
    assert.equal(result.status, 0, `${script} failed.`);
  }
}

let registry;
let runtime;
try {
  registry = JSON.parse(await readFile(registryPath, "utf8"));
  runtime = await readFile(runtimePath, "utf8");
} catch (error) {
  throw new Error(
    "Widget bundles are missing. Run npm run check:widgets to build and validate them.",
    { cause: error },
  );
}

const names = ["DailyMenuWidget", "KitchenWidget", "ReviewsWidget"];
assert.deepEqual(Object.keys(registry.widgets).sort(), [...names].sort());
for (const widget of plugin[1].widgets) {
  assert.deepEqual(
    [...widget.ios.supportedFamilies].sort(),
    ["systemSmall", "systemMedium", "systemLarge"].sort(),
    `${widget.name} must be offered in every iPhone Home Screen size`,
  );
}
const context = vm.createContext({ console });
vm.runInContext(runtime, context, {
  filename: "ExpoWidgets.bundle",
  timeout: 10_000,
});
assert.equal(typeof context.__expoWidgetRender, "function");

const fixtureDate = "2026-11-19";
const fixtureTimestamp = Date.parse(`${fixtureDate}T20:00:00Z`);
const dish = (id, name = id) => ({
  id,
  foodItemId: id,
  name,
  url: `buckysbites://dish/${encodeURIComponent(id)}?date=${fixtureDate}&meal=Lunch&offering=${encodeURIComponent(id)}`,
  calories: 460,
  protein: 23,
  price: 9.5,
  personalRating: 5,
});
const station = (meal, index) => ({
  key: `${meal.toLowerCase()}-${index}`,
  name: `${meal} kitchen ${index}`,
  url: `buckysbites://kitchen/${meal.toLowerCase()}-${index}?meal=${meal}`,
  items: [dish(`${meal} dish ${index}`)],
  message: null,
});
const kitchen = (key, name) => ({
  key,
  name,
  url: `buckysbites://kitchen/${key}`,
  rotatingItems: Array.from({ length: 6 }, (_, i) =>
    dish(`${name} featured ${i}`),
  ),
  favoriteItems: Array.from({ length: 6 }, (_, i) =>
    dish(`${name} favorite ${i}`),
  ),
  message: null,
  favoritesMessage: null,
});
const review = (id) => ({
  id,
  foodName: `${id} dish`,
  author: `${id} author`,
  stars: 4,
  comment: `${id} comment`,
  score: 7,
  createdAt: `${fixtureDate}T19:00:00Z`,
  url: `buckysbites://ratings?reviewId=${id}`,
});
const initial = registry.widgets.DailyMenuWidget.initialProps;
assert.ok(
  initial,
  "The widget gallery needs initial props before the app launches.",
);
const populated = {
  ...initial,
  schemaVersion: 1,
  date: fixtureDate,
  dateLabel: "Thu, Nov 19",
  generatedAt: `${fixtureDate}T20:00:00Z`,
  meal: "Lunch",
  menus: {
    Lunch: Array.from({ length: 5 }, (_, i) => station("Lunch", i)),
    Dinner: Array.from({ length: 5 }, (_, i) => station("Dinner", i)),
  },
  kitchens: [
    kitchen("global-grill", "The Global Grill"),
    kitchen("fresh-bytes", "Fresh Bytes"),
  ],
  recentReviews: Array.from({ length: 5 }, (_, i) => review(`recent${i}`)),
  topReviews: Array.from({ length: 5 }, (_, i) => review(`top${i}`)),
  menuMessage: null,
};

function nodesIn(node) {
  if (Array.isArray(node)) return node.flatMap(nodesIn);
  if (!node || typeof node !== "object") return [];
  return [node, ...nodesIn(node.props?.children)];
}

let rendered = 0;
function render(
  name,
  props,
  family,
  colorScheme,
  widgetRenderingMode,
  configuration,
) {
  const layout = registry.widgets[name].layout;
  assert.equal(typeof layout, "string");
  vm.runInContext(`globalThis.__expoWidgetLayout = (${layout});`, context, {
    timeout: 1_000,
  });
  // JSON crossing matches the native extension boundary and rejects accidental
  // dependence on Date instances, closures, or object prototypes in app props.
  context.__checkProps = JSON.parse(JSON.stringify(props));
  context.__checkEnvironment = {
    timestamp: fixtureTimestamp,
    widgetFamily: family,
    colorScheme,
    widgetRenderingMode,
    configuration,
    widgetContentMargins: { top: 16, bottom: 16, leading: 16, trailing: 16 },
  };
  const tree = vm.runInContext(
    "__expoWidgetRender(__checkProps, __checkEnvironment)",
    context,
    { timeout: 1_000 },
  );
  const nodes = nodesIn(tree);
  assert.ok(nodes.length > 1, `${name} must render a native view tree`);
  for (const node of nodes) {
    assert.equal(
      typeof node.type,
      "string",
      `${name} left an unresolved component`,
    );
    assert.ok(!/RedBox/.test(node.type), `${name} rendered a runtime error`);
  }
  const modifiers = nodes.flatMap((node) => node.props?.modifiers ?? []);
  const backgrounds = modifiers.filter(
    (modifier) => modifier.$type === "containerBackground",
  );
  assert.ok(
    backgrounds.some((modifier) => modifier.container === "widget"),
    `${name} needs a WidgetKit background`,
  );
  const widgetLinks = modifiers.filter(
    (modifier) => modifier.$type === "widgetURL",
  );
  assert.equal(widgetLinks.length, 1, `${name} must set exactly one widgetURL`);
  const links = [
    ...widgetLinks.map((modifier) => modifier.url),
    ...nodes.flatMap((node) =>
      node.props?.destination ? [node.props.destination] : [],
    ),
  ];
  for (const link of links) {
    const url = new URL(link);
    assert.equal(url.protocol, "buckysbites:");
    assert.ok(
      ["menu", "kitchen", "dish", "ratings"].includes(url.hostname),
      `Unknown app route: ${link}`,
    );
    assert.ok(
      !link.includes("undefined") && !link.includes("null"),
      `Invalid deep link: ${link}`,
    );
  }
  const texts = nodes.flatMap((node) =>
    typeof node.props?.text === "string" ? [node.props.text] : [],
  );
  assert.ok(texts.length > 0, `${name} must have readable text`);
  assert.ok(
    !texts.some((text) => /\b(?:undefined|NaN)\b/.test(text)),
    `${name} displays an invalid value`,
  );
  rendered++;
  return { tree, nodes, texts, text: texts.join("\n"), links };
}

const families = ["systemSmall", "systemMedium", "systemLarge"];
const appearances = [
  ["light", "fullColor"],
  ["dark", "fullColor"],
  ["light", "accented"],
  ["dark", "accented"],
];
for (const family of families) {
  for (const [scheme, mode] of appearances) {
    const run = (name, props, config) =>
      render(name, props, family, scheme, mode, config);
    const menu = run("DailyMenuWidget", populated);
    assert.ok(menu.text.includes("Lunch dish 0"));
    assert.equal(menu.text.includes("Dinner dish 0"), family === "systemLarge");
    const dinner = run("DailyMenuWidget", { ...populated, meal: "Dinner" });
    assert.ok(dinner.text.includes("Dinner dish 0"));
    assert.equal(
      dinner.text.includes("Lunch dish 0"),
      family === "systemLarge",
    );
    for (const [key, title] of [
      ["global_grill", "The Global Grill"],
      ["fresh_bytes", "Fresh Bytes"],
    ]) {
      for (const selection of ["featured", "favorites"]) {
        const result = run("KitchenWidget", populated, {
          kitchenKey: key,
          mode: selection,
        });
        const label = selection === "featured" ? "featured" : "favorite";
        assert.ok(
          result.text.includes(`${title} ${label} 0`),
          `${key}/${selection} must show the selected kitchen and mode`,
        );
        assert.ok(
          !result.text.includes(
            `${title} ${label === "featured" ? "favorite" : "featured"} 0`,
          ),
        );
        const visible = result.texts.filter((text) =>
          text.startsWith(`${title} ${label} `),
        );
        assert.equal(
          visible.length,
          family === "systemSmall" ? 1 : family === "systemMedium" ? 2 : 3,
        );
      }
    }
    for (const selection of ["recent", "top"]) {
      const result = run("ReviewsWidget", populated, { mode: selection });
      assert.ok(result.text.includes(`${selection}0 comment`));
      assert.ok(
        !result.text.includes(
          `${selection === "recent" ? "top" : "recent"}0 comment`,
        ),
      );
      const visible = result.texts.filter((text) =>
        new RegExp(`^${selection}\\d comment$`).test(text),
      );
      assert.equal(visible.length, family === "systemLarge" ? 2 : 1);
    }
    for (const name of names) {
      run(name, registry.widgets[name].initialProps, {});
      const expired = run(
        name,
        {
          ...registry.widgets[name].initialProps,
          expired: true,
        },
        {},
      );
      assert.ok(
        /open/i.test(expired.text),
        `${name} must explain how to refresh an expired timeline`,
      );
    }
    const unavailable = run(
      "KitchenWidget",
      { ...populated, kitchens: [] },
      { kitchenKey: "missing", mode: "favorites" },
    );
    assert.ok(
      !unavailable.text.includes("featured 0") &&
        !unavailable.text.includes("favorite 0"),
    );
    const noFavorites = structuredClone(populated);
    noFavorites.kitchens[1].favoriteItems = [];
    noFavorites.kitchens[1].favoritesMessage = "No favorites on this menu.";
    assert.ok(
      run("KitchenWidget", noFavorites, {
        kitchenKey: "fresh_bytes",
        mode: "favorites",
      }).text.includes("No favorites on this menu."),
    );
    const long = structuredClone(populated);
    const hostileText =
      'Very long café name 🥗 é "quoted" <script>literal</script>\n'.repeat(30);
    for (const meal of ["Lunch", "Dinner"])
      for (const entry of long.menus[meal]) {
        entry.name = hostileText;
        entry.items[0].name = hostileText;
      }
    for (const entry of long.kitchens) {
      entry.name = hostileText;
      for (const item of [...entry.rotatingItems, ...entry.favoriteItems]) {
        item.name = hostileText;
        item.calories = null;
        item.protein = null;
      }
    }
    for (const entry of [...long.recentReviews, ...long.topReviews]) {
      entry.foodName = hostileText;
      entry.author = hostileText;
      entry.comment = hostileText;
    }
    for (const name of names) {
      const result = run(name, long, {
        kitchenKey: "fresh_bytes",
        mode: name === "ReviewsWidget" ? "top" : "featured",
      });
      const longNodes = result.nodes.filter((node) =>
        node.props?.text?.includes("Very long café"),
      );
      assert.ok(longNodes.length > 0);
      for (const node of longNodes)
        assert.ok(
          node.props.modifiers?.some(
            (modifier) => modifier.$type === "lineLimit",
          ),
          `${name} must constrain unbounded names and comments`,
        );
    }
  }
}
console.log(
  `Validated ${rendered} isolated widget renders across every iPhone size, light/dark/tinted appearances, configurations, empty states, and long text. Native pixel layout still requires a simulator or device.`,
);
