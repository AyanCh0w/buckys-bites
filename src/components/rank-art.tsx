import { useId } from "react";
import Svg, { Circle, ClipPath, Defs, Image, Path } from "react-native-svg";
import type { KarmaRank } from "../lib/karma-ranks";

export const rankTextures = {
  bronze: require("../../assets/ranks/bronze.webp"),
  silver: require("../../assets/ranks/silver.webp"),
  gold: require("../../assets/ranks/gold.webp"),
  platinum: require("../../assets/ranks/platinum.webp"),
  diamond: require("../../assets/ranks/diamond.webp"),
};

// Angular silhouettes echo the supplied competitive-game rank reference.
const emblems = {
  bronze: "M12 22 50 54 88 22 84 53 50 84 16 53Z",
  silver:
    "M10 9 44 39 44 92 29 79 29 48 12 32Z M90 9 56 39 56 92 71 79 71 48 88 32Z",
  gold: "M10 9 36 30 36 45 45 54 45 92 27 78 27 49 12 33Z M90 9 64 30 64 45 55 54 55 92 73 78 73 49 88 33Z M39 31 61 31 56 45 50 51 44 45Z",
  platinum:
    "M10 9 35 29 35 44 15 34Z M90 9 65 29 65 44 85 34Z M40 32 60 32 56 47 50 52 44 47Z M15 43 50 66 85 43 79 60 50 81 21 60Z M25 70 50 87 75 70 50 98Z",
  diamond:
    "M9 9 33 27 33 45 14 34Z M91 9 67 27 67 45 86 34Z M39 30 61 30 57 47 50 55 43 47Z M5 44 50 70 95 44 78 66 50 86 22 66Z M17 69 42 85 42 99 32 90Z M83 69 58 85 58 99 68 90Z",
};

export function RankEmblem({
  rank,
  size = 48,
}: {
  rank: KarmaRank;
  size?: number;
}) {
  const clip = `rank-emblem-${useId().replace(/:/g, "")}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 106" aria-hidden>
      <Defs>
        <ClipPath id={clip}>
          <Path d={emblems[rank.id]} />
        </ClipPath>
      </Defs>
      <Path d={emblems[rank.id]} fill={rank.color} />
      <Image
        href={rankTextures[rank.id]}
        width="100"
        height="106"
        preserveAspectRatio="xMidYMid slice"
        clipPath={`url(#${clip})`}
      />
      <Path
        d={emblems[rank.id]}
        fill="none"
        stroke={rank.highlight}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <Path
        d="M17 27 50 57 83 27 M50 57 50 98"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.28"
        strokeWidth="1.6"
        clipPath={`url(#${clip})`}
      />
    </Svg>
  );
}

/** Texture is clipped to an annulus, leaving the avatar's center untouched. */
export function RankRing({ rank, size }: { rank: KarmaRank; size: number }) {
  const clip = `rank-ring-${useId().replace(/:/g, "")}`;
  const ringPath =
    "M50 1a49 49 0 1 0 0 98a49 49 0 1 0 0-98Z M50 9a41 41 0 1 0 0 82a41 41 0 1 0 0-82Z";
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{ position: "absolute", inset: 0 }}
      pointerEvents="none"
      aria-hidden
    >
      <Defs>
        <ClipPath id={clip}>
          <Path d={ringPath} clipRule="evenodd" />
        </ClipPath>
      </Defs>
      <Path d={ringPath} fillRule="evenodd" fill={rank.color} />
      <Image
        href={rankTextures[rank.id]}
        width="100"
        height="100"
        clipPath={`url(#${clip})`}
      />
      <Circle
        cx="50"
        cy="50"
        r="48.5"
        fill="none"
        stroke={rank.highlight}
        strokeWidth="0.8"
      />
      <Circle
        cx="50"
        cy="50"
        r="41.5"
        fill="none"
        stroke={rank.highlight}
        strokeOpacity="0.65"
        strokeWidth="0.7"
      />
    </Svg>
  );
}
