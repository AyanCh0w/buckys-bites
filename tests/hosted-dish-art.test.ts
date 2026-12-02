import test from "node:test";
import assert from "node:assert/strict";
import {
  updateDishDownloads,
  hostedDishArtwork,
  indexDishDownloads,
} from "../src/lib/hosted-dish-art";

test("an open app discovers uploads, replacements and deletions and reuses unchanged downloads", async () => {
  const calls: string[][] = [];
  const sign = async (paths: string[]) => {
    calls.push(paths);
    return paths.map((path) => ({
      path,
      signedUrl: "https://example.test/" + path + "?token=test",
    }));
  };
  const named = {
    path: "dishes/mac-and-cheese.webp",
    revision: "2026-12-01",
    food_item_id: null,
  };
  const exact = {
    path: "dishes/item-1.png",
    revision: "2026-12-02",
    food_item_id: null,
  };
  const first = await updateDishDownloads([named], {}, sign, 0);
  const lookup = (rows: (typeof named)[], files: typeof first) =>
    hostedDishArtwork(
      indexDishDownloads(rows, files),
      "item-1",
      "Mac & Cheese",
    );
  assert.equal(lookup([named], first), first[named.path].url);
  const second = await updateDishDownloads([named, exact], first, sign, 1000);
  assert.equal(lookup([named, exact], second), second[exact.path].url);
  const replaced = { ...exact, revision: "2026-12-03" };
  const third = await updateDishDownloads([replaced], second, sign, 2000);
  assert.notEqual(third[exact.path].url, second[exact.path].url);
  assert.deepEqual(Object.keys(third), [exact.path]);
  assert.deepEqual(calls, [[named.path], [exact.path], [exact.path]]);
  await updateDishDownloads([replaced], third, sign, third[exact.path].expires);
  assert.equal(calls.length, 4);
});
