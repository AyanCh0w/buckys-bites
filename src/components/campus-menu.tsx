import { useMemo } from "react";
import { RefreshControl, View } from "react-native";
import {
  campusCafeStatus,
  campusMenuEntries,
  type DiningLocation,
} from "../lib/dining-locations";
import { campusDate } from "../lib/domain";
import { CafeHours } from "./cafe-hours";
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
  const { cafe, closure, hasMenu, hours } = campusCafeStatus(
    catalog,
    location.key,
    now,
  );
  const items = useMemo(
    () =>
      campusMenuEntries(catalog, location.key, date, data.profile.dietary).map(
        ({ food, offering, service }) => ({
          food,
          offering,
          meal: service.name === "All Day" ? undefined : service.name,
        }),
      ),
    [catalog, location, date, data.profile.dietary],
  );
  const loading =
    refreshing && !hasMenu && !closure && cafe?.website_info?.date !== date;
  const filtered = hasMenu && data.profile.dietary.length > 0;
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
        cafeName={cafe?.name ?? location.name}
        items={items}
        date={date}
        refreshControl={refreshControl}
        notice={
          closure && (
            <T style={s.caption}>{closure.closure_message || "Closed today"}</T>
          )
        }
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
      categoryHref={(category) => ({
        pathname: "/cafe/[key]/[category]",
        params: { key: location.key, category },
      })}
      refreshControl={refreshControl}
    >
      <View style={{ marginTop: 12 }}>
        <CafeHours catalog={catalog} cafeKey={location.key} now={now} />
        {syncError && <T style={s.caption}>{syncError}</T>}
      </View>
      {!items.length && (
        <EmptyState
          title={
            closure
              ? "Closed"
              : loading
                ? "Checking menu"
                : filtered
                  ? "No Matching Meals"
                  : "No Dishes Listed"
          }
          text={
            closure?.closure_message ??
            (filtered
              ? "You can change your dietary preferences in Nutrition settings."
              : loading
                ? "Fetching the dining publication."
                : cafe?.website_info?.date === date
                  ? "SCU Dining hasn’t listed individual items for this day."
                  : "The menu for this day is unavailable.")
          }
        />
      )}
    </CafeMenu>
  );
}
