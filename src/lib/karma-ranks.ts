import type { Review } from "./types";

export const KARMA_RANKS = [
  {
    id: "bronze",
    name: "Bronze",
    minimum: 5,
    color: "#C77C45",
    highlight: "#FFD1A3",
  },
  {
    id: "silver",
    name: "Silver",
    minimum: 15,
    color: "#A8B6C8",
    highlight: "#E6EDF5",
  },
  {
    id: "gold",
    name: "Gold",
    minimum: 50,
    color: "#E9B640",
    highlight: "#FFE39B",
  },
  {
    id: "platinum",
    name: "Platinum",
    minimum: 100,
    color: "#78CACD",
    highlight: "#C3F5F1",
  },
  {
    id: "diamond",
    name: "Diamond",
    minimum: 500,
    color: "#88ADFF",
    highlight: "#D0DEFF",
  },
] as const;

export type KarmaRank = (typeof KARMA_RANKS)[number];
export type KarmaRankId = KarmaRank["id"];

export function normalizeKarma(value: number) {
  return Number.isFinite(value) ? Math.trunc(value) : 0;
}

export function karmaRank(value: number): KarmaRank | null {
  const karma = normalizeKarma(value);
  return KARMA_RANKS.findLast((rank) => karma >= rank.minimum) ?? null;
}

export function displayedKarmaRank(karma: number, showRing: unknown) {
  return showRing === true ? karmaRank(karma) : null;
}

export function karmaProgress(value: number) {
  const karma = normalizeKarma(value);
  const rank = karmaRank(karma);
  const nextRank = KARMA_RANKS.find((tier) => tier.minimum > karma) ?? null;
  const floor = rank?.minimum ?? 0;
  return {
    karma,
    rank,
    nextRank,
    remaining: nextRank ? nextRank.minimum - karma : 0,
    progress: nextRank
      ? Math.max(0, Math.min(1, (karma - floor) / (nextRank.minimum - floor)))
      : 1,
  };
}

/** Public review rows carry the author's full server-calculated karma. */
export function reviewerKarma(
  reviews: readonly Review[],
  userId: string | null,
) {
  if (!userId) return 0;
  return normalizeKarma(
    reviews.find((review) => review.user_id === userId)?.karma ?? 0,
  );
}
