import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { transformSync } from "esbuild";

// Exercise the real lifecycle component while keeping React Native and Expo out
// of Node. Data/renderer correctness is covered by widget-data/timeline tests and
// check:widgets; these probes target cancellation and synchronization races.
const source = transformSync(
  readFileSync(
    new URL("../src/components/WidgetSync.ios.tsx", import.meta.url),
    "utf8",
  ),
  { loader: "tsx", format: "cjs", target: "node24" },
).code;

type Props = { marker: string; expired: boolean };
type Entry = { date: Date; props: Props };
type Effect = { dependencies: unknown[]; cleanup?: () => void };
const nextBoundaryDelay = 7 * 60_000;

function setup(available = true, ready = true) {
  const writes = {
    daily: [] as Entry[][],
    kitchen: [] as Entry[][],
    reviews: [] as Entry[][],
  };
  const loaded: string[] = [];
  const warnings: unknown[][] = [];
  const refs: { current: unknown }[] = [];
  const effects: Effect[] = [];
  const timeouts = new Map<number, { callback: () => void; delay: number }>();
  const intervals = new Map<number, () => void>();
  let nextTimer = 1;
  let refIndex = 0;
  let effectIndex = 0;
  let pending: (() => void)[] = [];
  let onAppState: ((state: string) => void) | undefined;
  let refreshes = 0;
  let accountRefreshes = 0;
  let failPrepare = false;
  const state = {
    catalog: {},
    data: { reviews: [], profile: { dietary: [] } },
    userId: "account-a" as string | null,
    ready,
    refresh: async () => {
      refreshes++;
    },
    refreshAccount: async () => {
      accountRefreshes++;
    },
  };
  const AppState = {
    currentState: "active",
    addEventListener(_event: string, listener: (state: string) => void) {
      onAppState = listener;
      return {
        remove() {
          onAppState = undefined;
        },
      };
    },
  };
  const parts = (props: Props) => ({
    daily: props,
    kitchen: props,
    reviews: props,
  });
  const mocks: Record<string, unknown> = {
    react: {
      useRef(value: unknown) {
        const slot = refIndex++;
        refs[slot] ??= { current: value };
        return refs[slot];
      },
      useEffect(callback: () => void | (() => void), dependencies: unknown[]) {
        const slot = effectIndex++;
        const old = effects[slot];
        if (
          old &&
          dependencies.length === old.dependencies.length &&
          dependencies.every((value, index) =>
            Object.is(value, old.dependencies[index]),
          )
        )
          return;
        pending.push(() => {
          old?.cleanup?.();
          effects[slot] = { dependencies, cleanup: callback() || undefined };
        });
      },
    },
    "react-native": { AppState },
    expo: { requireOptionalNativeModule: () => (available ? {} : null) },
    "../state/AppProvider": { useApp: () => state },
    "../lib/widget-data": {
      buildWidgetSnapshot(
        _catalog: unknown,
        _data: unknown,
        userId: string | null,
      ) {
        return {
          marker: `snapshot:${userId ?? "guest"}`,
          expired: false,
          kitchens: [{ name: "Fresh Bytes", key: "fresh-bytes" }],
        };
      },
    },
    "../lib/widget-timeline": {
      widgetTimelineDates(_catalog: unknown, now: Date) {
        // A service boundary can fall before the next half hour. The immediate
        // fallback must expire here, even if async preparation never resumes.
        return [
          now,
          new Date(+now + nextBoundaryDelay),
          new Date(+now + 86_400_000),
        ];
      },
      splitWidgetSnapshot: parts,
      expiredWidgetSnapshot: (props: Props) => ({ ...props, expired: true }),
      *iterateWidgetTimeline(
        _catalog: unknown,
        _data: unknown,
        userId: string | null,
        now: Date,
      ) {
        for (let index = 0; index < 10; index++) {
          if (failPrepare && index === 4)
            throw new Error("Could not prepare future menus");
          yield {
            date: new Date(+now + index * 30 * 60_000),
            props: {
              marker: `timeline:${userId ?? "guest"}:${index}`,
              expired: index === 9,
            },
          };
        }
      },
    },
  };
  for (const [name, kind] of [
    ["DailyMenuWidget", "daily"],
    ["KitchenWidget", "kitchen"],
    ["ReviewsWidget", "reviews"],
  ] as const)
    mocks[`../widgets/${name}`] = {
      default: {
        updateTimeline(entries: Entry[]) {
          writes[kind].push(entries);
        },
        setConfigurationParameterEnum(
          _name: string,
          options: { name: string; value: string }[],
        ) {
          assert.equal(options[0].value, "fresh_bytes");
        },
      },
    };
  const module = { exports: {} as { default: () => null } };
  vm.runInNewContext(
    source,
    {
      module,
      exports: module.exports,
      __DEV__: true,
      require(name: string) {
        loaded.push(name);
        assert.ok(name in mocks, `Unexpected runtime import: ${name}`);
        return mocks[name];
      },
      console: { warn: (...values: unknown[]) => warnings.push(values) },
      setTimeout(callback: () => void, delay: number) {
        const id = nextTimer++;
        timeouts.set(id, { callback, delay });
        return id;
      },
      clearTimeout(id: number) {
        timeouts.delete(id);
      },
      setInterval(callback: () => void) {
        const id = nextTimer++;
        intervals.set(id, callback);
        return id;
      },
      clearInterval(id: number) {
        intervals.delete(id);
      },
    },
    { filename: "WidgetSync.ios.tsx" },
  );

  function render() {
    refIndex = 0;
    effectIndex = 0;
    pending = [];
    assert.equal(module.exports.default(), null);
    for (const effect of pending) effect();
  }
  async function flushOne() {
    const next = [...timeouts].sort(
      (a, b) => a[1].delay - b[1].delay || a[0] - b[0],
    )[0];
    if (!next) return false;
    timeouts.delete(next[0]);
    next[1].callback();
    await Promise.resolve();
    await Promise.resolve();
    return true;
  }
  async function flushAll() {
    let count = 0;
    while (await flushOne())
      assert.ok(++count < 100, "Unexpected repeating timeout");
  }
  return {
    state,
    writes,
    loaded,
    warnings,
    render,
    flushOne,
    flushAll,
    failPreparation() {
      failPrepare = true;
    },
    foreground() {
      AppState.currentState = "active";
      onAppState?.("active");
    },
    background() {
      AppState.currentState = "background";
      onAppState?.("background");
    },
    tick() {
      for (const callback of intervals.values()) callback();
    },
    counts: () => ({
      refreshes,
      accountRefreshes,
      intervals: intervals.size,
      listener: Boolean(onAppState),
    }),
    unmount() {
      for (const effect of effects) effect.cleanup?.();
    },
  };
}

test("Expo Go never imports widget modules, writes timelines, or starts listeners", () => {
  const app = setup(false);
  app.render();
  assert.equal(
    app.loaded.some((name) => name.startsWith("../widgets/")),
    false,
  );
  assert.equal(app.writes.daily.length, 0);
  assert.equal(app.counts().intervals, 0);
  assert.equal(app.counts().listener, false);
  app.unmount();
});

test("widgets wait for readiness and expire the immediate snapshot at the next menu boundary", async () => {
  const app = setup(true, false);
  app.render();
  assert.equal(app.writes.daily.length, 0);
  app.state.ready = true;
  app.render();
  for (const history of Object.values(app.writes)) {
    assert.equal(history.length, 1);
    const immediate = history[0];
    assert.equal(immediate.length, 2);
    assert.equal(immediate[0].props.marker, "snapshot:account-a");
    assert.equal(immediate[1].props.expired, true);
    assert.equal(+immediate[1].date - +immediate[0].date, nextBoundaryDelay);
  }
  await app.flushAll();
  assert.equal(app.writes.daily.at(-1)?.length, 10);
  app.unmount();
});

test("sign-out during timeline preparation immediately replaces personal content and cancels the old batch", async () => {
  const app = setup();
  app.render();
  await app.flushOne(); // First four entries prepared; the generator has yielded.
  app.state.userId = null;
  app.render();
  assert.equal(app.writes.kitchen.at(-1)?.[0].props.marker, "snapshot:guest");
  await app.flushAll();
  for (const history of Object.values(app.writes)) {
    assert.equal(history.length, 3);
    assert.ok(
      history
        .slice(1)
        .flat()
        .every((entry) => !entry.props.marker.includes("account-a")),
    );
    assert.equal(history.at(-1)?.[0].props.marker, "timeline:guest:0");
  }
  app.unmount();
});

test("foreground refreshes public reviews and menus; background intervals stay idle", () => {
  const app = setup();
  app.render();
  app.background();
  app.tick();
  assert.equal(app.writes.daily.length, 1);
  app.foreground();
  assert.equal(app.writes.daily.length, 2);
  assert.equal(app.counts().refreshes, 1);
  assert.equal(app.counts().accountRefreshes, 1);
  app.tick();
  assert.equal(app.writes.daily.length, 3);
  app.unmount();
});

test("unmount cancels prepared updates, removes the listener, and clears the interval", async () => {
  const app = setup();
  app.render();
  await app.flushOne();
  app.unmount();
  await app.flushAll();
  assert.equal(app.writes.daily.length, 1);
  assert.equal(app.counts().listener, false);
  assert.equal(app.counts().intervals, 0);
});

test("a later preparation failure preserves the expiring immediate schedule", async () => {
  const app = setup();
  app.failPreparation();
  app.render();
  await app.flushAll();
  assert.equal(app.writes.daily.length, 1);
  assert.equal(app.writes.daily[0].at(-1)?.props.expired, true);
  assert.equal(
    +app.writes.daily[0][1].date - +app.writes.daily[0][0].date,
    nextBoundaryDelay,
  );
  assert.equal(app.warnings.length, 1);
  app.unmount();
});
