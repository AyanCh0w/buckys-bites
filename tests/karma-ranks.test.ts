import assert from "node:assert/strict";
import test from "node:test";
import {
  displayedKarmaRank,
  karmaProgress,
  karmaRank,
  reviewerKarma,
} from "../src/lib/karma-ranks";
import { applyReviewVote } from "../src/lib/domain";
import { applyProfile, removeReview } from "../src/state/account-mutations";
import type { AppData, Review } from "../src/lib/types";

test("ranks unlock exactly at 5, 15, 50, 100, and 500 current karma", () => {
  for (const [karma, expected] of [
    [-10, null],
    [0, null],
    [4, null],
    [5, "bronze"],
    [14, "bronze"],
    [15, "silver"],
    [49, "silver"],
    [50, "gold"],
    [99, "gold"],
    [100, "platinum"],
    [499, "platinum"],
    [500, "diamond"],
    [100000, "diamond"],
  ] as const)
    assert.equal(karmaRank(karma)?.id ?? null, expected, `${karma} karma`);
  for (const invalid of [NaN, Infinity, -Infinity])
    assert.equal(karmaRank(invalid), null);
});

test("progress measures the current tier, handles negative karma, and completes at Diamond", () => {
  assert.equal(karmaProgress(0).remaining, 5);
  assert.equal(karmaProgress(-3).remaining, 8);
  assert.equal(karmaProgress(-3).progress, 0);
  assert.equal(karmaProgress(5).progress, 0);
  assert.equal(karmaProgress(10).progress, 0.5);
  assert.equal(karmaProgress(10).remaining, 5);
  assert.equal(karmaProgress(15).nextRank?.id, "gold");
  assert.equal(karmaProgress(300).progress, 0.5);
  assert.equal(karmaProgress(500).nextRank, null);
  assert.equal(karmaProgress(500).remaining, 0);
  assert.equal(karmaProgress(900).progress, 1);
});

test("rings require explicit opt-in and cannot display an unearned rank", () => {
  for (const hidden of [undefined, null, false, 1, "true"]) {
    assert.equal(displayedKarmaRank(500, hidden), null);
  }
  assert.equal(displayedKarmaRank(4, true), null);
  assert.equal(displayedKarmaRank(15, true)?.id, "silver");
  assert.equal(displayedKarmaRank(14, true)?.id, "bronze");
});

const review = {
  id: "review",
  user_id: "author",
  karma: 14,
  score: 1,
  upvotes: 1,
  downvotes: 0,
} as Review;
const data: AppData = {
  profile: {
    display_name: "Bucky",
    avatar_id: "chef",
    show_rank_ring: true,
    dietary: [],
    goals: {},
    haptics: false,
  },
  logs: [],
  history: [],
  submissions: [],
  favorites: [],
  votes: {},
  reviews: [
    review,
    { ...review, id: "sibling", score: 13 },
    { ...review, id: "other", user_id: "other", karma: 500 },
  ],
};

test("karma uses the server's author total rather than summing repeated aggregate values", () => {
  assert.equal(reviewerKarma(data.reviews, "author"), 14);
  assert.equal(reviewerKarma([review], "author"), 14);
  assert.equal(reviewerKarma(data.reviews, null), 0);
  assert.equal(reviewerKarma(data.reviews, "missing"), 0);
});

test("votes, removed votes, and deleted reviews update the rank on every author avatar", () => {
  const promoted = applyReviewVote(data, review, 1);
  assert.equal(
    karmaRank(reviewerKarma(promoted.reviews, "author"))?.id,
    "silver",
  );
  assert.deepEqual(
    promoted.reviews.slice(0, 2).map((row) => row.karma),
    [15, 15],
  );
  const removedVote = applyReviewVote(promoted, promoted.reviews[0], 0);
  assert.equal(
    karmaRank(reviewerKarma(removedVote.reviews, "author"))?.id,
    "bronze",
  );
  const removedReview = removeReview(promoted, "sibling");
  assert.equal(karmaRank(reviewerKarma(removedReview.reviews, "author")), null);
  assert.equal(reviewerKarma(removedReview.reviews, "other"), 500);
});

test("turning off a ring updates only the owner's public reviews, including a false-only patch", () => {
  const changed = applyProfile(data, "author", { show_rank_ring: false });
  assert.equal(changed.profile.show_rank_ring, false);
  assert.deepEqual(
    changed.reviews.slice(0, 2).map((row) => row.show_rank_ring),
    [false, false],
  );
  assert.equal(changed.reviews[2], data.reviews[2]);
});
