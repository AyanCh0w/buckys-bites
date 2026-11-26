import { View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { Art, Icon, T, Tap } from "./ui";
import { useApp } from "../state/AppProvider";
import { useTheme } from "../state/ThemeProvider";
import { NUTRIENTS, formatAmount, nutritionTotals } from "../lib/domain";
import { totalIncludesEstimate } from "../lib/nutrition-display";

export function HomeNutrition({ date }: { date: string }) {
  const { data } = useApp();
  const { colors, s } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const logs = data.logs.filter((log) => log.local_date === date);
  const totals = nutritionTotals(logs);
  const narrow = width < 360 || fontScale > 1.3;
  return (
    <Tap
      padding="none"
      accessibilityLabel="View today’s nutrition"
      onPress={() =>
        router.navigate({ pathname: "/(tabs)/nutrition", params: { date } })
      }
    >
      <View style={{ paddingVertical: 12, gap: 14 }}>
        <View style={s.between}>
          <T accessibilityRole="header" style={s.sectionTitle}>
            Today’s Nutrition
          </T>
          <Icon name="chevron-forward" color={colors.muted} size={17} />
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 16 }}>
          {NUTRIENTS.slice(0, 4).map((nutrient) => (
            <View
              key={nutrient.key}
              style={{
                width: narrow ? "50%" : "25%",
                gap: 4,
                alignItems: "center",
              }}
            >
              <Art name={`icons/${nutrient.icon}`} size={32} />
              <T numeric>
                {formatAmount(
                  logs.length && totals[nutrient.key].missing === logs.length
                    ? null
                    : totals[nutrient.key].value,
                  1,
                  totalIncludesEstimate(logs, nutrient),
                )}{" "}
                {nutrient.unit}
              </T>
              <T style={s.caption}>{nutrient.label}</T>
            </View>
          ))}
        </View>
        <T style={s.caption}>
          {logs.length
            ? `${logs.length} ${logs.length === 1 ? "item" : "items"} logged today${NUTRIENTS.slice(0, 4).some((n) => totals[n.key].missing > 0) ? " · Some nutrition is unavailable" : ""}`
            : "Your first bite starts the day. Add food to see it here."}
        </T>
      </View>
    </Tap>
  );
}
