import assert from "node:assert/strict";
import test from "node:test";
import { parseServings, validateFoodLog } from "../src/lib/food-log";
import { isDateKey } from "../src/lib/domain";
import {
  initialChoices,
  toggleChoice,
  validChoices,
  validMenuSelection,
} from "../src/lib/menu-options";
import { timedFetch } from "../src/lib/timed-fetch";
import type { Offering } from "../src/lib/types";

test("portion entry accepts fractions and decimal commas but rejects malformed and unsafe values", () => {
  for (const [raw, expected] of [
    [".5", 0.5],
    ["0,25", 0.25],
    [" 2 ", 2],
    ["100", 100],
    ["1.", 1],
  ] as const)
    assert.equal(parseServings(raw), expected);
  for (const raw of [
    "",
    " ",
    "0",
    "-1",
    "100.01",
    "Infinity",
    "NaN",
    "1e2",
    "0x10",
    "1.2.3",
    "1/2",
    "abc",
    "1,2,3",
  ])
    assert.equal(parseServings(raw), null, raw);
});

test("log writes reject invalid meals, portions, future dates and expired timestamps before mutation", () => {
  const now = Date.parse("2026-11-26T21:00:00Z");
  assert.doesNotThrow(() =>
    validateFoodLog(
      0.5,
      "Lunch",
      new Date(now - 30 * 86400000).toISOString(),
      now,
    ),
  );
  for (const value of [0, -1, 101, NaN, Infinity])
    assert.throws(() => validateFoodLog(value, "Lunch"));
  assert.throws(() => validateFoodLog(1, "All Day"));
  for (const date of [
    "bad",
    new Date(now + 1).toISOString(),
    new Date(now - 30 * 86400000 - 1).toISOString(),
  ])
    assert.throws(() => validateFoodLog(1, "Lunch", date, now));
});

test("dish selections reject duplicate or stale keys, invalid sizes and group limits", () => {
  const offering = {
    serving_options: [{ label: "Small", published_serving: true }],
    modifier_groups: [
      {
        name: "Bread",
        min: 1,
        max: 1,
        options: [
          { key: "a", label: "A", default: true },
          { key: "b", label: "B" },
        ],
      },
    ],
  } as Offering;
  assert.ok(validMenuSelection(offering, "Small", ["a"]));
  for (const choices of [[], ["a", "a"], ["a", "b"], ["stale"], ["a", "stale"]])
    assert.equal(validChoices(offering, choices), false);
  assert.equal(validMenuSelection(offering, "Removed size", ["a"]), false);
  assert.equal(validMenuSelection(offering, undefined, ["a"]), false);
  assert.equal(validChoices(undefined, ["a"]), false);
  assert.ok(validMenuSelection(undefined, undefined, []));
  assert.deepEqual(initialChoices(offering, '["a","a"]'), ["a"]);
  assert.deepEqual(
    toggleChoice(["a"], offering.modifier_groups![0], {
      key: "stale",
      label: "Stale",
    }),
    ["a"],
  );
});

test("date routes accept real leap days and reject invalid or repeated parameters", () => {
  for (const value of ["2024-02-29", "2026-11-26"]) assert.ok(isDateKey(value));
  for (const value of [
    "2026-02-29",
    "2026-11-31",
    "2026-1-1",
    "bad",
    "",
    ["2026-11-26"],
    undefined,
  ])
    assert.equal(isDateKey(value), false);
});

test("stalled requests time out and explicit cancellation remains effective without retrying", async () => {
  let calls = 0;
  const stalled: typeof fetch = async (_input, init) => {
    calls++;
    return new Promise((_resolve, reject) => {
      const abort = () => reject(new Error("aborted"));
      if (init?.signal?.aborted) abort();
      else init?.signal?.addEventListener("abort", abort, { once: true });
    });
  };
  await assert.rejects(
    timedFetch("https://example.invalid", undefined, stalled, 10),
    /aborted/,
  );
  assert.equal(calls, 1);
  const controller = new AbortController();
  const request = timedFetch(
    "https://example.invalid",
    { signal: controller.signal },
    stalled,
    10000,
  );
  controller.abort();
  await assert.rejects(request, /aborted/);
  assert.equal(calls, 2);
  await assert.rejects(
    timedFetch(
      "https://example.invalid",
      { signal: controller.signal },
      stalled,
    ),
    /aborted/,
  );
  const response = new Response("ok");
  assert.equal(
    await timedFetch("https://example.invalid", {}, async () => response, 10),
    response,
  );
});
