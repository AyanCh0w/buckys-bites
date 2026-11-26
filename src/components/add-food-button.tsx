import { ActivityIndicator, View } from "react-native";
import { useTheme } from "../state/ThemeProvider";
import type { HapticCue } from "../lib/haptics";
import { AssetImage, Icon, T, Tap } from "./ui";

export function AddFoodArt({ size = 44 }: { size?: number }) {
  return (
    <AssetImage
      source={require("../../assets/ui/add-food.png")}
      style={{ width: size, height: size }}
      fallback={<Icon name="add" size={size * 0.6} />}
    />
  );
}

export function AddFoodButton({
  title = "Add food",
  label,
  compact = false,
  disabled = false,
  loading = false,
  haptic,
  onPress,
}: {
  title?: string;
  label?: string;
  compact?: boolean;
  disabled?: boolean;
  loading?: boolean;
  haptic?: HapticCue | false;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Tap
      feedback="scale"
      padding="none"
      highlightRadius={compact ? 16 : 22}
      disabled={disabled || loading}
      haptic={haptic}
      onPress={onPress}
      accessibilityLabel={label ?? title}
      accessibilityState={{ busy: loading }}
    >
      <View
        style={{
          minHeight: compact ? 48 : 60,
          paddingHorizontal: compact ? 8 : 16,
          paddingVertical: 8,
          borderRadius: compact ? 16 : 22,
          borderCurve: "continuous",
          backgroundColor: colors.accentLight,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
        }}
      >
        {loading ? (
          <ActivityIndicator color={colors.accent} />
        ) : (
          <AddFoodArt size={compact ? 32 : 42} />
        )}
        <T
          style={{
            fontSize: compact ? 14 : 17,
            fontWeight: "600",
            color: colors.accent,
            flexShrink: 1,
          }}
        >
          {title}
        </T>
        {!compact && (
          <Icon name="arrow-forward" size={18} color={colors.accent} />
        )}
      </View>
    </Tap>
  );
}
