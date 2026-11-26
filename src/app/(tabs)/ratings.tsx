import { useTheme } from "../../state/ThemeProvider";
import React, { useState } from "react";
import { FlatList, RefreshControl, ScrollView, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  FixedScreen,
  Chip,
  EmptyState,
  Button,
  Icon,
  T,
  Tap,
  tabContentBottomPadding,
} from "../../components/ui";
import { ReviewCard } from "../../components/ReviewCard";
import { ReviewButton } from "../../components/review-button";
import { ReviewSort } from "../../components/ReviewSort";
import { ScrollEdgeFade } from "../../components/scroll-under-bar";
import { useApp } from "../../state/AppProvider";
import {
  hasReviewText,
  reviewFeed,
  type FeedMode,
  type TopPeriod,
} from "../../lib/discovery";

const ratingsHeaderStyle = { paddingTop: 8 };

export default function Ratings() {
  const { colors, s } = useTheme();
  const { dish, reviewId } = useLocalSearchParams<{
    dish?: string;
    reviewId?: string;
  }>();
  const {
    data,
    catalog,
    userId,
    backendAvailable,
    resolveId,
    refreshAccount,
    notify,
  } = useApp();
  const [mode, setMode] = useState<FeedMode>("For You");
  const [period, setPeriod] = useState<TopPeriod>("Day");
  const [refreshing, setRefreshing] = useState(false);
  const retry = async () => {
    setRefreshing(true);
    try {
      await refreshAccount();
    } catch {
      notify("Couldn’t refresh your reviews. Try again.", { tone: "error" });
    } finally {
      setRefreshing(false);
    }
  };
  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={() => {
        void retry();
      }}
      tintColor={colors.accent}
    />
  );
  if (reviewId) {
    const selected = data.reviews.find(
      (review) => review.id === resolveId(reviewId) && hasReviewText(review),
    );
    return (
      <FixedScreen tab title="Ratings" headerStyle={ratingsHeaderStyle}>
        <ScrollEdgeFade inline edge="top" id="reviewEdge" />
        <ScrollView
          key={reviewId}
          style={{ flex: 1 }}
          refreshControl={refreshControl}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={[
            s.inset,
            { paddingBottom: tabContentBottomPadding },
          ]}
        >
          <Tap
            padding="row"
            style={{ marginLeft: -12, alignSelf: "flex-start" }}
            accessibilityLabel="View all reviews"
            onPress={() => {
              router.setParams({ reviewId: "", dish: "" });
            }}
          >
            <View style={s.inline}>
              <Icon name="chevron-back" size={15} color={colors.accent} />
              <T style={s.link}>All reviews</T>
            </View>
          </Tap>
          {selected ? (
            <ReviewCard review={selected} />
          ) : (
            <View style={{ gap: 16 }}>
              <T style={s.body}>
                {backendAvailable === null
                  ? "Loading review…"
                  : backendAvailable
                    ? "This review is no longer available."
                    : "Couldn’t load this review."}
              </T>
              {backendAvailable === false && (
                <Button
                  secondary
                  title="Try again"
                  loading={refreshing}
                  onPress={() => {
                    void retry();
                  }}
                />
              )}
            </View>
          )}
        </ScrollView>
      </FixedScreen>
    );
  }
  const reviews = reviewFeed({
    reviews: data.reviews,
    mode,
    period,
    catalog,
    interests: data,
    userId,
  }).filter(
    (r) =>
      !dish ||
      catalog.foods.some(
        (f) => f.food_item_id === r.food_item_id && f.name === dish,
      ),
  );
  return (
    <FixedScreen
      tab
      title="Ratings"
      headerStyle={ratingsHeaderStyle}
      right={
        <ReviewButton
          label="Choose a dish to review"
          onPress={() => router.push("/menu")}
        />
      }
    >
      <View style={[s.inset, { paddingTop: 8, gap: 12 }]}>
        <ReviewSort
          mode={mode}
          period={period}
          onMode={setMode}
          onPeriod={setPeriod}
        />
        {dish && (
          <View style={{ alignSelf: "flex-start" }}>
            <Chip
              title={dish + " ×"}
              haptic="release"
              onPress={() => router.setParams({ dish: "" })}
            />
          </View>
        )}
      </View>
      <ScrollEdgeFade inline edge="top" id="ratingsEdge" />
      <FlatList
        style={{ flex: 1 }}
        refreshControl={refreshControl}
        contentInsetAdjustmentBehavior="automatic"
        data={reviews}
        keyExtractor={(r) => r.id}
        renderItem={({ item }) => <ReviewCard review={item} />}
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingBottom: tabContentBottomPadding,
        }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyState
            art="leave-a-review"
            loading={refreshing}
            title={
              backendAvailable === null
                ? "Loading Reviews"
                : backendAvailable === false
                  ? "Reviews Unavailable"
                  : "No Comments Yet"
            }
            text={
              backendAvailable === null
                ? "Finding the latest from other Broncos…"
                : backendAvailable === false
                  ? "Couldn’t load reviews. Check your connection and try again."
                  : mode === "Top" && period !== "All time"
                    ? "Try a longer timeframe."
                    : "Written reviews will appear here."
            }
            action={
              backendAvailable === null
                ? undefined
                : backendAvailable === false
                  ? refreshing
                    ? "Trying again…"
                    : "Try again"
                  : "Find a dish"
            }
            onPress={() => {
              if (backendAvailable === false) {
                if (!refreshing) void retry();
              } else router.push("/menu");
            }}
          />
        }
      />
    </FixedScreen>
  );
}
