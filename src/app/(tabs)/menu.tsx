import { useTheme } from "../../state/ThemeProvider";
import React, { useMemo, useState } from "react";
import {
  Platform,
  RefreshControl,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import { router } from "expo-router";
import { useApp } from "../../state/AppProvider";
import ChoiceMenu from "../../components/ChoiceMenu";
import { sampleDate, sampleMenuTime } from "../../lib/campus-catalog";
import { useCampusNow } from "../../lib/use-campus-now";
import {
  Art,
  EmptyState,
  FixedScreen,
  Icon,
  T,
  Tap,
  tabContentBottomPadding,
} from "../../components/ui";
import { FoodImage } from "../../components/Food";
import { BakeryMenuArt } from "../../components/bakery-menu-art";
import { MealHighlights } from "../../components/KitchenDishes";
import { MenuEntrance } from "../../components/MenuEntrance";
import { useHaptic } from "../../lib/haptics";
import { currentMealPicks } from "../../lib/home";
import { campusDate, dateLabel, timeLabel } from "../../lib/domain";
import {
  BAKERY_KEY,
  DEFAULT_STARRED_KITCHENS,
  browsingCatalog,
  kitchenMenus,
} from "../../lib/menu";

import {
  diningLocations,
  locationCatalog,
  type DiningLocation,
} from "../../lib/dining-locations";
import { LocationTabs } from "../../components/location-tabs";
import { CafeHours } from "../../components/cafe-hours";
import { CampusMenu } from "../../components/campus-menu";

// Keep kitchen links illustrated when a closure leaves no featured dish.
const kitchenArtwork: Record<string, string> = {
  acai: "dishes/build-your-own-acai-bowl",
  "la-parrilla": "dishes/la-parrilla-builder",
  sushi: "dishes/build-your-own-poke-bowl",
  "simply-oasis": "icons/salads",
  "stacks-deli": "dishes/build-your-own-deli-sandwich",
  garden: "dishes/build-your-own-salad",
  "global-grill": "icons/bowls",
  slice: "icons/pizza",
  "spice-market": "icons/bowls",
  trattoria: "dishes/build-your-own-pasta-full",
};

export default function Menu() {
  const { sampleMenu, setSampleMenu } = useApp();
  const [location, setLocation] = useState<DiningLocation>(diningLocations[0]);
  return (
    <FixedScreen
      title="Menu"
      tab
      right={
        <ChoiceMenu
          label={sampleMenu ? `Sample · ${dateLabel(sampleDate)}` : "Today"}
          accessibilityLabel={
            sampleMenu
              ? `Menu day, sample ${dateLabel(sampleDate)}`
              : "Menu day, today"
          }
          options={[
            { value: "today", label: "Today" },
            {
              value: "sample",
              label: `Sample day · ${dateLabel(sampleDate, { month: "short", day: "numeric", year: "numeric" })}`,
            },
          ]}
          selected={sampleMenu ? "sample" : "today"}
          onSelect={(value) => setSampleMenu(value === "sample")}
        />
      }
    >
      <LocationTabs selected={location} onSelect={setLocation} />
      {location.key === "benson" ? (
        <BensonMenu />
      ) : (
        <CampusMenu key={location.key} location={location} />
      )}
    </FixedScreen>
  );
}

function BensonMenu() {
  const playHaptic = useHaptic();
  const { width, fontScale } = useWindowDimensions();
  const artSize = width < 360 || fontScale > 1.3 ? 72 : 96;
  const { colors, s } = useTheme();
  const {
    catalog: fullCatalog,
    sampleMenu,
    data,
    userId,
    refreshing,
    refresh,
    syncError,
    profileStatus,
    toggleKitchenStar,
  } = useApp();
  const catalog = useMemo(
    () =>
      browsingCatalog(
        locationCatalog(fullCatalog, "benson"),
        data.profile.dietary,
      ),
    [fullCatalog, data.profile.dietary],
  );
  const now = useCampusNow();
  const starred = data.profile.starred_kitchens ?? DEFAULT_STARRED_KITCHENS;
  const kitchens = kitchenMenus(
    catalog,
    now,
    data.reviews,
    userId,
    data.profile.dietary,
    starred,
  );
  const sync = catalog.services
    .map((s) => s.last_successful_sync_at)
    .filter(Boolean)
    .sort()
    .at(-1);
  const highlights = currentMealPicks(
    catalog,
    data.reviews,
    userId,
    data.profile.dietary,
    now,
  );
  const highlightPosition = kitchens.findIndex(
    (kitchen) => !starred.includes(kitchen.key),
  );
  const mealHighlights = highlights.meal && highlights.dishes.length > 0 && (
    <MealHighlights
      foods={highlights.dishes}
      date={campusDate(now)}
      meal={highlights.meal}
      sequence={highlightPosition < 0 ? kitchens.length : highlightPosition}
    />
  );
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: 24,
        paddingBottom: tabContentBottomPadding,
      }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            if (Platform.OS === "android") playHaptic("release");
            void refresh();
          }}
          tintColor={colors.accent}
        />
      }
    >
      <CafeHours catalog={fullCatalog} cafeKey="marketplace-2" now={now} />
      <CafeHours catalog={fullCatalog} cafeKey="mission-bakery" now={now} />
      {!kitchens.length && (
        <EmptyState
          title={
            data.profile.dietary.length
              ? "No Matching Meals"
              : "No Dishes Listed"
          }
          text={
            data.profile.dietary.length
              ? "You can change your dietary preferences in Nutrition settings."
              : "The dining website has no listed dishes for this day."
          }
        />
      )}
      {kitchens.map((kitchen, index) => {
        const isStarred = starred.includes(kitchen.key);
        const kitchenArt = (
          <Art
            name={kitchenArtwork[kitchen.key] ?? "icons/bucky-chef"}
            size={artSize}
          />
        );
        return (
          <React.Fragment key={kitchen.key}>
            {index === highlightPosition && mealHighlights}
            <MenuEntrance
              sequence={
                index +
                (mealHighlights &&
                index >= highlightPosition &&
                highlightPosition >= 0
                  ? 1
                  : 0)
              }
              style={{
                flexDirection: "row",
                alignItems: "center",
                borderBottomWidth: 0.5,
                borderColor: colors.rule,
              }}
            >
              <Tap
                padding="none"
                style={{ flex: 1, marginLeft: -12, marginVertical: 4 }}
                contentStyle={{ paddingHorizontal: 12, paddingVertical: 4 }}
                onPress={() =>
                  router.push({
                    pathname: "/kitchen/[key]",
                    params: {
                      key: kitchen.key,
                      cafe: kitchen.cafe,
                    },
                  })
                }
                accessibilityLabel={`${kitchen.name}, ${kitchen.hours.label}. Open menu`}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 14,
                    minHeight: 108,
                  }}
                >
                  <View style={{ opacity: kitchen.open ? 1 : 0.35 }}>
                    {kitchen.key === BAKERY_KEY ? (
                      <BakeryMenuArt date={kitchen.date} size={artSize} />
                    ) : kitchen.key === "fire" ? (
                      <Art
                        name="dishes/signature-smash-burger"
                        size={artSize}
                      />
                    ) : kitchen.featured ? (
                      <FoodImage
                        food={kitchen.featured}
                        size={artSize}
                        fallback={kitchenArt}
                      />
                    ) : (
                      kitchenArt
                    )}
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <T
                      style={{
                        fontSize: 19,
                        fontWeight: "600",
                        letterSpacing: -0.4,
                        color: kitchen.open ? colors.ink : colors.muted,
                      }}
                    >
                      {kitchen.name}
                    </T>
                    <T style={[s.caption, { fontSize: 12, lineHeight: 17 }]}>
                      {kitchen.hours.label}
                    </T>
                  </View>
                  <Icon
                    name="chevron-forward"
                    size={16}
                    color={kitchen.open ? colors.muted : colors.faint}
                  />
                </View>
              </Tap>
              <Tap
                padding="none"
                feedback="scale"
                highlightRadius={22}
                accessibilityLabel={`${isStarred ? "Unstar" : "Star"} ${kitchen.name}`}
                haptic={false}
                accessibilityState={{ selected: isStarred }}
                disabled={profileStatus !== "saved"}
                onPress={() => toggleKitchenStar(kitchen.key)}
              >
                <View style={s.iconButton}>
                  <Icon
                    name={isStarred ? "star" : "star-outline"}
                    sf={isStarred ? "star.fill" : "star"}
                    color={isStarred ? colors.accent : colors.muted}
                    size={21}
                  />
                </View>
              </Tap>
            </MenuEntrance>
          </React.Fragment>
        );
      })}
      {highlightPosition === -1 && mealHighlights}
      <T
        style={[
          s.caption,
          { fontSize: 11, marginTop: 22, textAlign: "center" },
        ]}
      >
        {sampleMenu
          ? `Saved menu · ${dateLabel(sampleDate, { month: "long", day: "numeric", year: "numeric" })} · ${timeLabel(sampleMenuTime.toISOString())} Pacific`
          : (syncError ??
            (sync
              ? "Updated " +
                dateLabel(campusDate(sync)) +
                ", " +
                timeLabel(sync)
              : "Menu saved on this device"))}
      </T>
    </ScrollView>
  );
}
