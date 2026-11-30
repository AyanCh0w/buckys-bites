import {
  Divider,
  HStack,
  Image,
  Link,
  Spacer,
  Text,
  VStack,
} from "@expo/ui/swift-ui";
import {
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { WidgetSnapshot } from "../lib/widget-data";
import { INITIAL_WIDGET_PROPS } from "./initial-props";

export type ReviewsWidgetProps = Pick<
  WidgetSnapshot,
  | "schemaVersion"
  | "date"
  | "dateLabel"
  | "generatedAt"
  | "recentReviews"
  | "topReviews"
> & { expired?: boolean; savedLabel?: string };

export type ReviewsConfiguration = { mode: "recent" | "top" };

const ReviewsLayout = (
  props: ReviewsWidgetProps,
  environment: WidgetEnvironment<ReviewsConfiguration>,
) => {
  "widget";
  const small = environment.widgetFamily === "systemSmall";
  const large =
    environment.widgetFamily === "systemLarge" ||
    environment.widgetFamily === "systemExtraLarge";
  const dark = environment.colorScheme === "dark";
  const tinted =
    environment.widgetRenderingMode === "accented" ||
    environment.widgetRenderingMode === "vibrant";
  const accent = tinted
    ? dark
      ? "#FFFFFF"
      : "#111113"
    : dark
      ? "#F08091"
      : "#A32035";
  const ink = dark ? "#F5F5F7" : "#161616";
  const muted = dark ? "#B5BEC6" : "#425766";
  const top = environment.configuration?.mode === "top";
  const reviews = (top ? props.topReviews : props.recentReviews).slice(
    0,
    large ? 2 : 1,
  );
  const lead = reviews[0];
  const title = top ? "Top this week" : "Recent reviews";
  const empty = props.expired
    ? "Open Bucky’s Bites to refresh."
    : !props.generatedAt
      ? "Open Bucky’s Bites to load reviews."
      : top
        ? "No written reviews this week. Check back after your next bite."
        : "Be the first to share a bite. Written reviews will appear here.";

  return (
    <VStack
      alignment="leading"
      spacing={large ? 9 : 6}
      modifiers={[
        frame({
          maxWidth: Infinity,
          maxHeight: Infinity,
          alignment: "topLeading",
        }),
        containerBackground(dark ? "#1C1C1E" : "#FFFFFF", "widget"),
        widgetURL(small && lead ? lead.url : "buckysbites://ratings"),
      ]}
    >
      <HStack spacing={5}>
        <Image
          systemName={top ? "trophy.fill" : "text.bubble.fill"}
          size={11}
          color={accent}
        />
        <Text
          modifiers={[
            font({ size: 10, weight: "bold" }),
            foregroundStyle(accent),
            lineLimit(1),
          ]}
        >
          {small ? (top ? "TOP THIS WEEK" : "RECENT REVIEW") : "BRONCO REVIEWS"}
        </Text>
        <Spacer minLength={0} />
        {!small && (
          <Text
            modifiers={[
              font({ size: 11, weight: "medium" }),
              foregroundStyle(muted),
            ]}
          >
            {top ? "This week" : "Latest"}
          </Text>
        )}
      </HStack>
      {large && (
        <Text
          modifiers={[
            font({ size: 23, weight: "bold", design: "rounded" }),
            foregroundStyle(ink),
          ]}
        >
          {title}
        </Text>
      )}
      {reviews.length ? (
        <VStack alignment="leading" spacing={large ? 11 : 0}>
          {reviews.map((review, index) => {
            const row = (
              <VStack
                alignment="leading"
                spacing={small ? 4 : 5}
                modifiers={[
                  frame({ maxWidth: Infinity, alignment: "leading" }),
                ]}
              >
                <HStack alignment="firstTextBaseline" spacing={8}>
                  <Text
                    modifiers={[
                      font({
                        size: small ? 16 : large ? 14 : 18,
                        weight: "bold",
                        design: "rounded",
                      }),
                      foregroundStyle(ink),
                      lineLimit(1),
                      minimumScaleFactor(0.85),
                      frame({ maxWidth: Infinity, alignment: "leading" }),
                    ]}
                  >
                    {review.foodName}
                  </Text>
                  {!small && (
                    <Text
                      modifiers={[
                        font({ size: 12, weight: "bold" }),
                        foregroundStyle(accent),
                      ]}
                    >{`${review.stars}/5`}</Text>
                  )}
                </HStack>
                {small && (
                  <Text
                    modifiers={[
                      font({ size: 11, weight: "bold" }),
                      foregroundStyle(accent),
                    ]}
                  >{`${review.stars}/5 stars`}</Text>
                )}
                <Text
                  modifiers={[
                    font({ size: small ? 12 : 13 }),
                    foregroundStyle(muted),
                    lineLimit(2),
                  ]}
                >
                  {review.comment}
                </Text>
                {!small && (
                  <Text
                    modifiers={[
                      font({ size: 10, weight: "medium" }),
                      foregroundStyle(muted),
                      lineLimit(1),
                    ]}
                  >
                    {`${review.author}${top ? ` · ${review.score} score` : ""}`}
                  </Text>
                )}
              </VStack>
            );
            return (
              <VStack key={review.id} alignment="leading" spacing={10}>
                {index > 0 && <Divider />}
                {small ? row : <Link destination={review.url}>{row}</Link>}
              </VStack>
            );
          })}
        </VStack>
      ) : (
        <VStack alignment="leading" spacing={7}>
          {!large && (
            <Text
              modifiers={[
                font({
                  size: small ? 18 : 23,
                  weight: "bold",
                  design: "rounded",
                }),
                foregroundStyle(ink),
                lineLimit(2),
              ]}
            >
              {title}
            </Text>
          )}
          <Text
            modifiers={[
              font({ size: 13 }),
              foregroundStyle(muted),
              lineLimit(small ? 3 : 4),
            ]}
          >
            {empty}
          </Text>
        </VStack>
      )}
      <Spacer minLength={0} />
      <HStack spacing={4}>
        <Text
          modifiers={[
            font({ size: 10, weight: "medium" }),
            foregroundStyle(muted),
            lineLimit(1),
          ]}
        >
          {props.expired
            ? "Open to refresh"
            : props.savedLabel ||
              (small && lead ? lead.author : "Bucky’s Bites")}
        </Text>
        <Spacer minLength={0} />
        {!small && (
          <Image systemName="arrow.up.right" size={10} color={muted} />
        )}
      </HStack>
    </VStack>
  );
};

export default createWidget<ReviewsWidgetProps, ReviewsConfiguration>(
  "ReviewsWidget",
  ReviewsLayout,
  INITIAL_WIDGET_PROPS,
);
