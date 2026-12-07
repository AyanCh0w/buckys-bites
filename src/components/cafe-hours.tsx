import { useState } from "react";
import { Link } from "expo-router";
import { View } from "react-native";
import { campusCafeStatus } from "../lib/dining-locations";
import { campusDate, dateLabel, timeLabel } from "../lib/domain";
import type { Catalog } from "../lib/types";
import { useTheme } from "../state/ThemeProvider";
import { Icon, T, Tap } from "./ui";

export function CafeHours({
  catalog,
  cafeKey,
  now,
}: {
  catalog: Catalog;
  cafeKey: string;
  now: Date;
}) {
  const { s, colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const { cafe, info, hours, closure } = campusCafeStatus(
    catalog,
    cafeKey,
    now,
  );
  if (!cafe) return null;
  const date = campusDate(now);
  const source = info?.source ?? `${cafe.source_url}${date}/`;
  const daily = closure ? [] : (info?.daily ?? []);
  const meals =
    !closure && !daily.length
      ? catalog.services.filter(
          (service) =>
            service.cafe_id === cafe.id &&
            service.service_date === date &&
            service.status === "published" &&
            service.starts_at &&
            service.ends_at,
        )
      : [];
  return (
    <View style={{ gap: 4, paddingVertical: 4 }}>
      <Tap
        padding="none"
        accessibilityLabel={`${cafe.name} hours, ${hours?.label ?? "Hours unavailable"}`}
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            paddingVertical: 8,
          }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <T accessibilityRole="header" style={{ fontWeight: "600" }}>
              {cafe.name}
            </T>
            <T style={s.caption}>{hours?.label ?? "Hours unavailable"}</T>
          </View>
          <Icon
            name={expanded ? "chevron-up" : "chevron-down"}
            sf={expanded ? "chevron.up" : "chevron.down"}
            size={16}
            color={colors.muted}
          />
        </View>
      </Tap>
      {expanded && (
        <View style={{ gap: 6, paddingBottom: 12 }}>
          {info?.special.map((notice, i) => (
            <T key={i}>{notice}</T>
          ))}
          {(daily.length > 0 || meals.length > 0) && (
            <T style={{ fontWeight: "600" }}>Hours for {dateLabel(date)}</T>
          )}
          {daily.map((row, i) => (
            <T key={i} style={s.caption}>
              {row.label} · {row.value}
            </T>
          ))}
          {meals.map((meal) => (
            <T key={meal.id} style={s.caption}>
              {meal.name} · {timeLabel(meal.starts_at)} –{" "}
              {timeLabel(meal.ends_at)}
            </T>
          ))}
          {(info?.weekly.length ?? 0) > 0 && (
            <T style={{ fontWeight: "600" }}>Weekly schedule</T>
          )}
          {info?.weekly.map((row, i) => (
            <T key={i} style={s.caption}>
              {row.label} · {row.value}
            </T>
          ))}
          {info?.summary && <T style={s.caption}>{info.summary}</T>}
          <Link
            href={source as `https://${string}`}
            style={{ color: colors.action }}
          >
            View on SCU Dining
          </Link>
        </View>
      )}
    </View>
  );
}
