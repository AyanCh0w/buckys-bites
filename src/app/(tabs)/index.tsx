import { useTheme } from "../../state/ThemeProvider";
import React, { useMemo, useEffect, useState } from "react";
import { Platform, RefreshControl, View } from "react-native";
import { router } from "expo-router";
import { useApp } from "../../state/AppProvider";
import { EmptyState, Page, T, Tap } from "../../components/ui";
import { DailySpecials } from "../../components/DailySpecials";
import { FoodHero, FoodRow } from "../../components/Food";
import { MenuEntrance } from "../../components/MenuEntrance";
import {
  campusDate,
  currentMeal,
  dateLabel,
  ratingFor,
} from "../../lib/domain";
import { campusPicks, homeSelection } from "../../lib/home";
import { normalizeHomeLayout, type HomeWidgetId } from "../../lib/home-layout";
import { useHaptic } from "../../lib/haptics";
import { browsingCatalog } from "../../lib/menu";
import { HomeReview } from "../../components/HomeReview";
import { HomeNutrition } from "../../components/home-nutrition";
import { AddFoodButton } from "../../components/add-food-button";
import { Avatar } from "../../components/Avatar";

export default function Home() {
  const playHaptic = useHaptic();
  const { colors, s } = useTheme();
  const {
    catalog: fullCatalog,
    data,
    userId,
    backendAvailable,
    refreshing,
    refresh,
    refreshAccount,
    refreshProfile,
    homeLayoutStatus,
    notify,
    syncError,
  } = useApp();
  const catalog = useMemo(
    () => browsingCatalog(fullCatalog, data.profile.dietary, "home"),
    [fullCatalog, data.profile.dietary],
  );
  const [now, setNow] = useState(new Date());
  const [refreshingReviews, setRefreshingReviews] = useState(false);
  async function refreshHome() {
    if (Platform.OS === "android") playHaptic("release");
    setRefreshingReviews(true);
    try {
      await Promise.all([
        refresh(),
        refreshAccount(),
        homeLayoutStatus === "error" ? refreshProfile() : Promise.resolve(),
      ]);
    } catch {
      notify("Couldn’t refresh reviews.");
    } finally {
      setRefreshingReviews(false);
    }
  }
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const { date, pick, featured, unrated } = homeSelection(
    catalog,
    data,
    userId,
    now,
  );
  const today = campusDate(now);
  const cafePicks = campusPicks(
    catalog,
    today,
    data.profile.dietary,
    data.reviews,
    userId,
    now,
  );
  const initialMeal = currentMeal(now) === "Dinner" ? "Dinner" : "Lunch";
  const widgets: Record<HomeWidgetId, React.ReactNode> = {
    review: (
      <View style={s.inset}>
        <HomeReview featured={featured} />
      </View>
    ),
    specials: (
      <DailySpecials
        catalog={fullCatalog}
        date={today}
        preferredMeal={initialMeal}
        dietary={data.profile.dietary}
      />
    ),
    campus:
      cafePicks.length > 0 ? (
        <View style={s.inset}>
          <T accessibilityRole="header" style={s.sectionTitle}>
            Around Campus
          </T>
          {cafePicks.map(({ food, offering, service }) => (
            <FoodRow
              key={offering.id}
              compact
              showKitchen
              food={food}
              date={today}
              offering={offering}
              meal={service.name === "All Day" ? undefined : service.name}
            />
          ))}
        </View>
      ) : null,
    pick: pick ? (
      <View style={s.inset}>
        <T accessibilityRole="header" style={s.sectionTitle}>
          Today’s Pick
        </T>
        <FoodHero food={pick.food} personalStars={pick.stars} date={date} />
      </View>
    ) : null,
    unrated:
      (backendAvailable || data.reviews.length > 0) && unrated.length > 0 ? (
        <View style={s.inset}>
          <T accessibilityRole="header" style={s.sectionTitle}>
            Dishes You Haven’t Rated
          </T>
          {unrated.map((food, index) => {
            const rating = ratingFor(data.reviews, food.food_item_id);
            return (
              <MenuEntrance key={food.food_item_id} sequence={index}>
                <FoodRow
                  food={food}
                  date={date}
                  compact
                  showKitchen
                  photoRating={rating.count ? rating.average : undefined}
                />
              </MenuEntrance>
            );
          })}
        </View>
      ) : null,
    nutrition: (
      <View style={s.inset}>
        <HomeNutrition date={today} />
      </View>
    ),
    add: (
      <View style={[s.inset, { gap: 8 }]}>
        <T accessibilityRole="header" style={s.sectionTitle}>
          Your Next Bite
        </T>
        <AddFoodButton
          title="Find food to add"
          onPress={() => router.navigate("/(tabs)/menu")}
        />
      </View>
    ),
  };
  const layout = normalizeHomeLayout(data.profile.home_layout);
  const shown = layout.filter((widget) => widget.enabled && widgets[widget.id]);
  return (
    <Page
      title="Bucky’s Bites"
      subtitle={dateLabel(today, {
        weekday: "long",
        month: "long",
        day: "numeric",
      })}
      right={
        <Tap
          padding="none"
          highlightRadius={30}
          onPress={() => router.push("/(tabs)/me")}
          accessibilityLabel="Open your profile"
        >
          <View
            style={{
              width: 60,
              height: 60,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Avatar value={data.profile.avatar_id} size={43} />
          </View>
        </Tap>
      }
      refreshControl={
        <RefreshControl
          refreshing={refreshing || refreshingReviews}
          onRefresh={refreshHome}
          tintColor={colors.accent}
        />
      }
    >
      {syncError && (
        <T style={[s.caption, s.inset, { marginBottom: 16 }]}>{syncError}</T>
      )}
      {homeLayoutStatus === "loading" && (
        <T style={[s.caption, s.inset, { paddingVertical: 24 }]}>
          Loading your homepage…
        </T>
      )}
      {homeLayoutStatus === "error" && (
        <View style={[s.inset, { gap: 8, marginBottom: 16 }]}>
          <T style={s.caption}>Your saved homepage couldn’t load.</T>
          <Tap
            accessibilityLabel="Retry loading your homepage"
            onPress={() => {
              void refreshProfile().catch(() =>
                notify("Couldn’t load your homepage.", { tone: "error" }),
              );
            }}
          >
            <T style={s.link}>Try again</T>
          </Tap>
        </View>
      )}
      {homeLayoutStatus !== "loading" &&
        shown.map((widget) => (
          <View
            key={widget.id}
            testID={`homepage-${widget.id}`}
            style={{ marginBottom: widget.id === "specials" ? 0 : 20 }}
          >
            {widgets[widget.id]}
          </View>
        ))}
      {homeLayoutStatus !== "loading" && !shown.length && (
        <EmptyState
          art="bucky-classic"
          title={
            layout.some((widget) => widget.enabled)
              ? "A Quiet Day on Campus"
              : "A Little Room to Breathe"
          }
          text={
            layout.some((widget) => widget.enabled)
              ? "Your widgets will appear when there’s something to show. Explore the menu or choose more widgets in Settings under Your homepage."
              : "Your home is yours. Add widgets in Settings under Your homepage whenever you’re ready."
          }
        />
      )}
    </Page>
  );
}
