import assert from "node:assert/strict";
import test from "node:test";
import { AccountMutations, applyProfile } from "../src/state/account-mutations";
import { defaultHomeLayout, moveHomeWidget } from "../src/lib/home-layout";
import type { AppData } from "../src/lib/types";

const data: AppData = {
  logs: [],
  history: [],
  submissions: [],
  reviews: [],
  votes: {},
  favorites: [],
  profile: {
    display_name: "Test",
    avatar_id: "classic",
    haptics: true,
    dietary: [],
    goals: {},
    home_layout: defaultHomeLayout(),
  },
};

test("failed layout save rolls back, rejects to the editor and can be retried without losing other preferences", async () => {
  const account = new AccountMutations(data, () => {});
  const draft = moveHomeWidget(defaultHomeLayout(), "specials", -1);
  const network = Promise.withResolvers<void>();
  const save = account.enqueue(
    {
      apply: (d) => applyProfile(d, "test", { home_layout: draft }),
      persist: () => network.promise,
      failed: () => {},
    },
    () => {},
  );
  const dietary = account.enqueue(
    {
      apply: (d) => applyProfile(d, "test", { dietary: ["Vegan"] }),
      persist: async () => {},
      failed: () => {},
    },
    () => {},
  );
  assert.deepEqual(account.current.profile.home_layout, draft);
  network.reject(new Error("Offline"));
  await assert.rejects(save, /Offline/);
  await dietary;
  assert.deepEqual(account.current.profile.home_layout, defaultHomeLayout());
  assert.deepEqual(account.current.profile.dietary, ["Vegan"]);
  let persisted: string | undefined;
  await account.enqueue(
    {
      apply: (d) => applyProfile(d, "test", { home_layout: draft }),
      persist: async (confirmed) => {
        persisted = JSON.stringify({
          ...confirmed.profile,
          home_layout: draft,
        });
      },
      failed: () => {},
    },
    () => {},
  );
  assert.deepEqual(JSON.parse(persisted!).home_layout, draft);
  assert.deepEqual(JSON.parse(persisted!).dietary, ["Vegan"]);
});

test("switching accounts settles pending layout editors and cannot write the old layout into a new account", async () => {
  const account = new AccountMutations(data, () => {});
  const network = Promise.withResolvers<void>();
  const save = account.enqueue(
    {
      apply: (d) => applyProfile(d, "test", { home_layout: [] }),
      persist: () => network.promise,
      failed: () => assert.fail("Must not notify the new account"),
    },
    () => assert.fail("Must not refresh the old account"),
  );
  const queued = account.enqueue(
    {
      apply: (d) => d,
      persist: async () => assert.fail("Must not run an old account write"),
      failed: () => {},
    },
    () => {},
  );
  account.reset(data);
  await assert.rejects(save, /account changed/i);
  await assert.rejects(queued, /account changed/i);
  network.resolve();
  await network.promise;
  assert.deepEqual(account.current, data);
  assert.equal(account.pending, false);
});
