import { useMemo } from "react";
import { RefreshControl, View } from "react-native";
import {
  campusCafeStatus,
  campusMenuEntries,
  type DiningLocation,
} from "../lib/dining-locations";
import { campusDate, dateLabel } from "../lib/domain";
import {
  freshBytesMenuDate,
  freshBytesMenuItems,
} from "../lib/fresh-bytes-menu";
import { useCampusNow } from "../lib/use-campus-now";
import { CafeCategory, CafeMenu } from "./cafe-menu";
import { useApp } from "../state/AppProvider";
import { useTheme } from "../state/ThemeProvider";
import { EmptyState, T } from "./ui";

export function CampusMenu({
  location,
  category,
}: {
  location: DiningLocation;
  category?: string;
}) {
  const { catalog, data, refreshing, refresh, syncError } = useApp();
  const { s, colors } = useTheme();
  const now = useCampusNow();
  const date = campusDate(now);
  const { closure, hasMenu, hours } = campusCafeStatus(
    catalog,
    location.key,
    now,
  );
  const items = useMemo(
    () =>
      location.key === "fresh-bytes"
        ? freshBytesMenuItems(catalog, date, data.profile.dietary)
        : campusMenuEntries(
            catalog,
            location.key,
            date,
            data.profile.dietary,
          ).map(({ food, offering, service }) => ({
            food,
            offering,
            meal: service.name === "All Day" ? undefined : service.name,
          })),
    [catalog, location, date, data.profile.dietary],
  );
  const filtered =
    (hasMenu || location.key === "fresh-bytes") &&
    data.profile.dietary.length > 0;
  const hasReference = items.some(
    (item) => "reference" in item && item.reference,
  );
  const notice =
    closure || hasReference ? (
      <View style={{ gap: 4, paddingVertical: 12 }}>
        {closure && (
          <T style={{ fontWeight: "600" }}>
            {closure.closure_message || "Closed today"}
          </T>
        )}
        {hasReference && (
          <T style={s.caption}>
            Saved menu ·{" "}
            {dateLabel(freshBytesMenuDate, { month: "short", day: "numeric" })}.{" "}
            {closure ? "Browse for your next visit. " : ""}Selection may change.
          </T>
        )}
      </View>
    ) : undefined;
  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={refresh}
      tintColor={colors.accent}
    />
  );
  if (category) {
    return (
      <CafeCategory
        category={category}
        cafeName={location.name}
        items={items}
        date={date}
        refreshControl={refreshControl}
        notice={notice}
        closed={hours?.open === false}
      />
    );
  }
  return (
    <CafeMenu
      tab
      collage
      closed={hours?.open === false}
      items={items}
      categoryOrder={
        location.key === "fresh-bytes" ? ["Tapas", "Milk Tea Bar"] : undefined
      }
      categoryHref={(category) => ({
        pathname: "/cafe/[key]/[category]",
        params: { key: location.key, category },
      })}
      refreshControl={refreshControl}
    >
      <View style={{ marginTop: 16, marginBottom: 6, gap: 2 }}>
        <T accessibilityRole="header" style={s.sectionTitle}>
          {location.name}
        </T>
        <T style={s.caption}>
          {location.building}
          {!closure && ` · ${hours?.label ?? "Hours unavailable"}`}
        </T>
        {syncError && <T style={s.caption}>{syncError}</T>}
      </View>
      {notice}
      {!items.length && (
        <EmptyState
          title={
            closure
              ? "Closed"
              : filtered
                ? "No Matching Meals"
                : "No Dishes Listed"
          }
          text={
            closure?.closure_message ??
            (filtered
              ? "You can change your dietary preferences in Nutrition settings."
              : "There’s no menu saved for this café today.")
          }
        />
      )}
    </CafeMenu>
  );
}
