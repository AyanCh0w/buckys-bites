import { View } from "react-native";
import { AssetImage, T, Tap } from "./ui";
import { useTheme } from "../state/ThemeProvider";

export function ReviewButton({
  title = "New review",
  label,
  onPress,
}: {
  title?: string;
  label?: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Tap
      padding="none"
      feedback="scale"
      highlightRadius={16}
      accessibilityLabel={label ?? title}
      onPress={onPress}
    >
      <View
        style={{
          minHeight: 48,
          paddingHorizontal: 8,
          paddingVertical: 6,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          backgroundColor: colors.accentLight,
          borderRadius: 16,
          borderCurve: "continuous",
        }}
      >
        <AssetImage
          source={require("../../assets/ui/new-review.png")}
          style={{ width: 34, height: 34 }}
          fallback={null}
        />
        <T
          style={{
            fontSize: 14,
            color: colors.accent,
            fontWeight: "600",
            flexShrink: 1,
          }}
        >
          {title}
        </T>
      </View>
    </Tap>
  );
}
