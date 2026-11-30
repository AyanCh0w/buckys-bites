import { View } from "react-native";
import { AssetImage } from "./ui";
import { assets } from "../data/assets";
import { AVATARS, avatarAsset, avatarId } from "../lib/avatars";
import { displayedKarmaRank } from "../lib/karma-ranks";
import { useTheme } from "../state/ThemeProvider";
import { RankRing } from "./rank-art";

export function Avatar({
  value,
  size = 40,
  karma = 0,
  showRankRing = false,
}: {
  value?: unknown;
  size?: number;
  karma?: number;
  showRankRing?: boolean;
}) {
  const { colors } = useTheme();
  const label = AVATARS.find((a) => a.id === avatarId(value))!.label;
  const rank = displayedKarmaRank(karma, showRankRing);
  if (rank) {
    return (
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${label} Bucky avatar, ${rank.name} rank`}
        style={{
          width: size,
          height: size,
          flexShrink: 0,
          borderRadius: size / 2,
          backgroundColor: colors.canvas,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <AssetImage
          source={assets[avatarAsset(value)]}
          style={{ width: size * 0.8, height: size * 0.8 }}
        />
        <RankRing rank={rank} size={size} />
      </View>
    );
  }
  return (
    <AssetImage
      source={assets[avatarAsset(value)]}
      style={{ width: size, height: size }}
      accessibilityLabel={`${label} Bucky avatar`}
    />
  );
}
